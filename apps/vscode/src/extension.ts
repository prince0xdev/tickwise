import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import * as vscode from 'vscode';
import {
  addDays, addFrench, type AiSession, ApiError, approvalUrl, computeDurations, dayKey, DEFAULT_PRIVACY, formatDuration, formatUsd, type GoalInput, isInsecure, localeTag, maskEntry, maskProject, normalizeServer, pickLocale, type Privacy, readLocaleFrom, Sender, type SentBatch, type Settings, t, TickwiseClient, totalSeconds, words,
} from '@tickwise/core';
import { AGENTS } from './agents.ts';
import { startedIn } from './claude-sessions.ts';
import { copilotCommand, copilotEnv, findCopilot } from './copilot.ts';
import { FRENCH } from './french.ts';
import { findGit, relativeEntity, type GitInfo } from './git.ts';
import { languageName } from './languages.ts';
import { LineCounter } from './lines.ts';
import { Queue } from './queue.ts';
import { kindOfTask, TaskWatch } from './tasks.ts';
import { categoryOf, Tracker, type Activity } from './tracker.ts';
import { cleanLayout, parseMessage, type Report, type Snapshot, type Status, type ToHost, type ViewState } from './view.ts';
import { page } from './webview/page.ts';

/** The test server of `pnpm demo`. It only listens on this computer, so its key is public. */
const DEMO = { server: 'http://127.0.0.1:8000', key: 'tw_test_demo' };
const TICK = 30_000, REFRESH = 60_000, PRIVACY_AGE = 5 * 60_000, KEPT_BATCHES = 30;

export function activate(context: vscode.ExtensionContext): void {
  addFrench(FRENCH);
  readLocaleFrom(() => pickLocale(vscode.env.language));
  const app = new App(context);
  context.subscriptions.push(app);
}

class App implements vscode.Disposable {
  readonly #context: vscode.ExtensionContext;
  readonly #tracker = new Tracker();
  readonly #tasks = new TaskWatch();
  readonly #lines = new LineCounter();
  readonly #queue: Queue;
  readonly #sender: Sender;
  readonly #bar: vscode.StatusBarItem;
  readonly #disposables: vscode.Disposable[] = [];
  readonly #views = new Set<vscode.Webview>();
  readonly #git = new Map<string, { at: number; info: Promise<GitInfo | null> }>();
  readonly #pauseFile: string;
  #key: string | undefined;
  #ready: Promise<void>;
  #privacy: { value: Privacy; at: number } | null = null;
  #snapshot: Snapshot | null = null;
  #report: Report | null = null;
  #readError: { status: Status; message: string } | null = null;
  #refreshing: Promise<void> | null = null;
  #lastActivity: Activity | null = null;
  #panel: vscode.WebviewPanel | null = null;

  constructor(context: vscode.ExtensionContext) {
    this.#context = context;
    const storage = context.globalStorageUri.fsPath;
    mkdirSync(storage, { recursive: true });
    this.#pauseFile = join(storage, 'pause');
    this.#queue = new Queue(join(storage, 'file'));
    this.#sender = new Sender({
      queue: this.#queue, privacy: () => this.#getPrivacy(), send: (beats) => this.#client().sendHeartbeats(beats), onSent: (batch) => this.#remember(batch),
    });

    this.#bar = vscode.window.createStatusBarItem('tickwise.today', vscode.StatusBarAlignment.Left, 0);
    this.#bar.name = t('Tickwise: today’s time');
    this.#snapshot = context.globalState.get<Snapshot>(`snapshot:${this.#server}`) ?? null;
    this.#ready = this.#loadKey();
    this.#render();
    this.#bar.show();
    this.#listen();
    this.#register();
    void this.#ready.then(() => this.#cycle(true));
    const timer = setInterval(() => { void this.#watchTasks(); void this.#cycle(); }, TICK);
    this.#disposables.push(this.#bar, { dispose: () => clearInterval(timer) });
  }

  dispose(): void { for (const item of this.#disposables) item.dispose(); }

  /* Settings and sign-in */

  get #config() { return vscode.workspace.getConfiguration('tickwise'); }
  get #server() { return normalizeServer(this.#config.get<string>('serverUrl') ?? '') ?? ''; }
  get #site() { return this.#context.globalState.get<string>(`site:${this.#server}`) ?? this.#server; }
  get #paused() { return existsSync(this.#pauseFile); }
  // One key per server: changing the address never sends another server's key.
  get #secret() { return `apiKey:${this.#server}`; }
  async #loadKey() { this.#key = this.#server ? await this.#context.secrets.get(this.#secret) : undefined; }

  #client(): TickwiseClient {
    const server = this.#server, key = this.#key;
    if (!server || !key) throw new ApiError(401, 'not_connected', t('Connect Tickwise to your server first.'));
    return new TickwiseClient({ baseUrl: server, apiKey: () => key });
  }

  async #getPrivacy(): Promise<Privacy> {
    if (!this.#privacy || Date.now() - this.#privacy.at > PRIVACY_AGE) {
      const value = await this.#client().request<Privacy>('GET', '/me/privacy');
      this.#privacy = { value: { ...DEFAULT_PRIVACY, ...value }, at: Date.now() };
    }
    const local = this.#config.get<string[]>('exclude') ?? [];
    return { ...this.#privacy.value, exclude: [...this.#privacy.value.exclude, ...local] };
  }

  /* Collecte */

  #listen(): void {
    const { workspace, window } = vscode;
    this.#disposables.push(
      window.onDidChangeActiveTextEditor((editor) => { if (editor && window.state.focused) { this.#leave(editor.document); void this.#touch(editor.document, false); } }),
      window.onDidChangeTextEditorSelection(({ textEditor, kind }) => { if (kind !== undefined) void this.#touch(textEditor.document, false); }),
      workspace.onDidSaveTextDocument((document) => void this.#touch(document, true)),
      workspace.onDidChangeTextDocument((event) => this.#changed(event)),
      workspace.onDidChangeConfiguration((event) => { if (event.affectsConfiguration('tickwise')) void this.#reconnect(); }),
      window.onDidChangeWindowState(({ focused }) => { void this.#watchTasks(); if (focused) void this.#cycle(); }),
      this.#context.secrets.onDidChange(() => void this.#reconnect()),
      vscode.tasks.onDidStartTask(({ execution }) => {
        const kind = kindOfTask(execution.task);
        if (kind) { this.#tasks.start(execution, kind, Date.now() / 1000); void this.#watchTasks(); }
      }),
      vscode.tasks.onDidEndTask(({ execution }) => { this.#tasks.end(execution); void this.#watchTasks(); }),
    );
  }

  #changed({ document, contentChanges, reason }: vscode.TextDocumentChangeEvent): void {
    if (!trackable(document) || !contentChanges.length) return;
    const changes = contentChanges.map(({ text, range }) => ({ text, removedLines: range.end.line - range.start.line, startLine: range.start.line }));
    const version = document.version;
    let saved = false;
    const onSave = vscode.workspace.onDidSaveTextDocument((other) => { saved ||= other === document; });
    // A file rewritten on disk by another program stays "not modified" after it reloads.
    setTimeout(() => {
      onSave.dispose();
      const external = !document.isDirty && !saved && document.version === version;
      this.#lines.add(document.uri.fsPath, changes, { external, undo: reason !== undefined });
      if (!external) void this.#touch(document, false);
    }, 60);
  }

  /** When you leave a file, its last lines leave with it. */
  #leave(next: vscode.TextDocument): void {
    const last = this.#lastActivity;
    if (!last || last.path === next.uri.fsPath || this.#paused || !this.#key) return;
    const count = this.#lines.take(last.path);
    if (count.human || count.unknown) this.#queue.add(this.#tracker.record({ ...last, isWrite: false }, count, Date.now() / 1000));
  }

  async #touch(document: vscode.TextDocument, isWrite: boolean): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    // Nothing counts if the window isn't focused or the file isn't in front of you.
    if (!this.#key || !editor || editor.document !== document || !vscode.window.state.focused || !trackable(document)) return;
    const path = document.uri.fsPath, time = Date.now() / 1000;
    if (!this.#tracker.isDue(path, isWrite, time) || this.#paused) return;
    const activity = await this.#activityOf(editor, isWrite);
    if (!this.#tracker.isDue(path, isWrite, time)) return;
    this.#lastActivity = activity;
    this.#tasks.worked(time);
    this.#queue.add(this.#tracker.record(activity, this.#lines.take(path), time));
    this.#render();
  }

  /** A build or a test counts for the file in front of the person. Its lines wait for the file's own heartbeat. */
  async #watchTasks(): Promise<void> {
    if (!this.#key) return;
    const time = Date.now() / 1000, paused = this.#paused, step = this.#tasks.next(time, vscode.window.state.focused && !paused);
    if (!step || paused) return;
    const editor = vscode.window.activeTextEditor;
    const activity = editor && trackable(editor.document) ? await this.#activityOf(editor, false) : this.#lastActivity;
    if (!activity) return;
    const category = step === 'done' ? activity.category : step;
    this.#queue.add(this.#tracker.record({ ...activity, category, isWrite: false }, { human: 0, unknown: 0 }, time));
    // Typing during a build must count at once, even in the same file.
    this.#tracker.reset();
    this.#render();
  }

  async #activityOf({ document, selection }: vscode.TextEditor, isWrite: boolean): Promise<Activity> {
    const path = document.uri.fsPath, line = selection.active.line + 1, column = selection.active.character + 1;
    const git = await this.#gitOf(path);
    const root = git?.root ?? vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath ?? null;
    const entity = relativeEntity(path, root);
    const machine = this.#config.get<string>('machineName')?.trim() || hostname();
    return {
      path, entity, project: root ? relativeEntity(root, null) : null, branch: git?.branch ?? null, language: languageName(document.languageId),
      category: categoryOf(entity, document.languageId, vscode.debug.activeDebugSession !== undefined),
      machine, editor: vscode.env.appName.includes('Visual Studio Code') ? 'VS Code' : vscode.env.appName, lines: document.lineCount, line, column, isWrite,
    };
  }

  #gitOf(path: string): Promise<GitInfo | null> {
    const folder = dirname(path), known = this.#git.get(folder);
    if (known && Date.now() - known.at < 5_000) return known.info;
    const info = findGit(folder);
    this.#git.set(folder, { at: Date.now(), info });
    return info;
  }

  /* Sending and reading */

  async #cycle(force = false): Promise<void> {
    if (!this.#key || !this.#server) { this.#render(); return; }
    const before = this.#queue.size;
    await this.#sender.flush(force);
    const stale = !this.#snapshot || Date.now() - this.#snapshot.at >= REFRESH - 5_000;
    if (force || (stale && vscode.window.state.focused) || this.#queue.size < before) await this.#refresh();
    this.#render();
  }

  #refresh(): Promise<void> {
    this.#refreshing ??= this.#read().finally(() => { this.#refreshing = null; });
    return this.#refreshing;
  }

  async #read(): Promise<void> {
    const server = this.#server;
    try {
      const client = this.#client();
      const [today, settings, goals] = await Promise.all([client.today(), client.request<Settings>('GET', '/me/settings'), client.goals()]);
      const day = { from: today.date, to: today.date };
      const project_id = today.current_project?.id;
      const [ai, sessions, files, branches] = await Promise.all([
        client.aiSummary(day), client.aiSessions(day), client.breakdown(day, 'file'),
        // An extra detail: if it's missing, the other figures still show.
        project_id ? client.request<Snapshot['branches']>('GET', '/stats/breakdown', { query: { ...day, by: 'branch', project_id } }).catch(() => undefined) : undefined,
      ]);
      if (server !== this.#server) return;
      this.#snapshot = { today, goals: goals.data, ai, sessions: sessions.data, files, branches, timezone: settings.timezone, at: Date.now() };
      this.#readError = null;
      await this.#context.globalState.update(`snapshot:${server}`, this.#snapshot);
      if (!this.#paused) await this.#nameSessions(sessions.data).catch(() => undefined); // Tried again at the next read.
    } catch (error) {
      const status = error instanceof ApiError ? (error.status === 401 || error.status === 403 ? 'auth' : 'error') : 'offline';
      this.#readError = { status, message: messageOf(error) };
    }
  }

  /** Claude Code doesn't say its project. For its sessions started in a folder open here, the extension does. */
  async #nameSessions(sessions: AiSession[]): Promise<void> {
    const folders = vscode.workspace.workspaceFolders?.filter(({ uri }) => ['file', 'vscode-remote'].includes(uri.scheme)).map(({ uri }) => uri.fsPath) ?? [];
    for (const { external_id, tool, project, started_at } of sessions) {
      if (tool !== 'claude_code' || project) continue;
      for (const folder of folders) {
        const root = (await findGit(folder))?.root ?? folder;
        const start = [folder, root].find((path) => startedIn(path, external_id));
        const name = start && maskProject(start, relativeEntity(root, null), await this.#getPrivacy());
        if (name) { await this.#client().saveAiSession({ external_id, tool, started_at, project: name }); break; }
      }
    }
  }

  async #loadReport(days: 7 | 30, project: string | null): Promise<void> {
    if (!this.#snapshot) return;
    const to = dayKey(Date.now() / 1000, this.#snapshot.timezone), period = { from: addDays(to, 1 - days), to };
    const query = { ...period, project_id: project ?? undefined };
    try {
      const client = this.#client();
      const [summary, timeline, projects, languages] = await Promise.all([
        client.request<Report['summary']>('GET', '/stats/summary', { query: { ...query, compare: true } }),
        client.request<Report['timeline']>('GET', '/stats/timeline', { query: { ...query, interval: 'day' } }),
        client.breakdown(period, 'project'),
        client.request<Report['languages']>('GET', '/stats/breakdown', { query: { ...query, by: 'language' } }),
      ]);
      this.#report = { days, project, summary, timeline, projects, languages };
    } catch (error) { this.#readError = { status: error instanceof ApiError ? 'error' : 'offline', message: messageOf(error) }; }
    this.#render();
  }

  #remember(batch: SentBatch): void {
    const kept = [batch, ...(this.#context.globalState.get<SentBatch[]>('sent') ?? [])].slice(0, KEPT_BATCHES);
    void this.#context.globalState.update('sent', kept);
  }

  async #reconnect(): Promise<void> {
    await this.#loadKey();
    this.#privacy = null;
    this.#report = null;
    this.#readError = null;
    this.#snapshot = this.#context.globalState.get<Snapshot>(`snapshot:${this.#server}`) ?? null;
    await this.#cycle(true);
  }

  /* Affichage */

  #status(): Status {
    if (!this.#key) return 'setup';
    if (this.#paused) return 'paused';
    if (this.#sender.state !== 'ok') return this.#sender.state;
    return this.#readError?.status ?? (this.#snapshot ? 'ok' : 'loading');
  }

  /** Time measured here since the last sending. It adds to the last known total. */
  #extraSeconds(): number {
    const zone = this.#snapshot?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    const day = dayKey(Date.now() / 1000, zone);
    return totalSeconds(computeDurations(this.#queue.entries.map((entry) => entry.beat).filter((beat) => dayKey(beat.time, zone) === day)));
  }

  #state(): ViewState {
    // Yesterday doesn't count for today: a total from another day isn't shown.
    const snapshot = this.#snapshot && dayKey(Date.now() / 1000, this.#snapshot.timezone) === this.#snapshot.today.date ? this.#snapshot : null;
    return {
      status: this.#status(), message: this.#sender.message || this.#readError?.message || '', pending: this.#queue.size, extraSeconds: this.#extraSeconds(),
      layout: cleanLayout(this.#context.globalState.get('layout')), snapshot, report: this.#report, now: Date.now(),
    };
  }

  #render(): void {
    const state = this.#state(), { status, snapshot } = state;
    const time = formatDuration((snapshot?.today.totals.human_seconds ?? 0) + state.extraSeconds);
    const icon = { setup: 'plug', loading: 'watch', ok: 'watch', offline: 'cloud-offline', error: 'warning', auth: 'key', paused: 'debug-pause' }[status];
    const text = { setup: t('Connect Tickwise'), loading: 'Tickwise', ok: time, offline: time, error: time, auth: t('Reconnect Tickwise'), paused: t('{0} paused', time) }[status];
    this.#bar.text = `$(${icon}) ${text}`;
    this.#bar.command = status === 'setup' || status === 'auth' ? 'tickwise.connect' : 'tickwise.widgets.focus';
    this.#bar.backgroundColor = status === 'auth' ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
    this.#bar.accessibilityInformation = { label: t('Tickwise, {0}, {1}', LABELS[status], text) };
    this.#bar.tooltip = this.#tooltip(state, time);
    void vscode.commands.executeCommand('setContext', 'tickwise.paused', status === 'paused');
    void vscode.commands.executeCommand('setContext', 'tickwise.connected', status !== 'setup');
    for (const view of this.#views) void view.postMessage(state);
  }

  #tooltip({ status, message, pending, snapshot }: ViewState, time: string): vscode.MarkdownString {
    const text = new vscode.MarkdownString();
    if (status !== 'setup') text.appendMarkdown(t('**{0} of coding today**\n\n', time));
    if (snapshot) {
      for (const project of snapshot.today.projects.slice(0, 4)) text.appendText(t('{0}: {1}', project.label, formatDuration(project.human_seconds))).appendMarkdown('\n\n');
      text.appendText(t('Agents: {0}, {1} estimated', formatDuration(snapshot.today.totals.agent_seconds), formatUsd(snapshot.today.totals.ai_cost_usd))).appendMarkdown('\n\n');
    }
    text.appendText(LABELS[status] + (message && status !== 'ok' && status !== 'paused' ? `. ${message}` : ''));
    if (pending) text.appendMarkdown('\n\n').appendText(t('{0} upload{1} waiting on this computer', pending, pending > 1 ? 's' : ''));
    return text;
  }

  #attach(webview: vscode.Webview, full: boolean): vscode.Disposable {
    const root = vscode.Uri.joinPath(this.#context.extensionUri, 'dist');
    webview.options = { enableScripts: true, localResourceRoots: [root] };
    const asset = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(root, name)).toString();
    webview.html = page({ script: asset('webview.js'), style: asset('webview.css'), source: webview.cspSource, full });
    this.#views.add(webview);
    const listener = webview.onDidReceiveMessage((value) => { const message = parseMessage(value); if (message) void this.#answer(message, webview); });
    return { dispose: () => { listener.dispose(); this.#views.delete(webview); } };
  }

  async #answer(message: ToHost, webview: vscode.Webview): Promise<void> {
    if (message.type === 'ready') void webview.postMessage(this.#state());
    else if (message.type === 'layout') { await this.#context.globalState.update('layout', message.layout); this.#render(); }
    else if (message.type === 'report') await this.#loadReport(message.days, message.project);
    else await vscode.commands.executeCommand(`tickwise.${message.command}`);
  }

  /* Commandes */

  #register(): void {
    const command = (name: string, action: () => unknown) => vscode.commands.registerCommand(`tickwise.${name}`, async () => {
      try { await action(); } catch (error) { void vscode.window.showErrorMessage(t('Tickwise: {0}', messageOf(error))); }
    });
    this.#disposables.push(
      vscode.workspace.registerTextDocumentContentProvider('tickwise', reportProvider),
      command('connect', () => this.#connect()), command('demo', () => this.#connectDemo()), command('disconnect', () => this.#disconnect()),
      command('pause', () => this.#setPaused(true)), command('resume', () => this.#setPaused(false)),
      command('open', () => this.#open()), command('site', () => this.#openSite('/app')), command('assistant', () => this.#openSite('/app/assistant')), command('journal', () => this.#openSite('/app/journal')),
      command('project', () => { const id = this.#snapshot?.today.current_project?.id; return this.#openSite(id ? `/app/projects/${encodeURIComponent(id)}` : '/app/projects'); }),
      command('goal', () => this.#createGoal()), command('refresh', () => this.#cycle(true)),
      command('log', () => this.#showLog()), command('diagnostic', () => this.#diagnose()), command('linkAgent', () => this.#linkAgent()),
      vscode.window.registerWebviewViewProvider('tickwise.widgets', {
        resolveWebviewView: (view) => { const attached = this.#attach(view.webview, false); view.onDidDispose(() => attached.dispose()); },
      }),
    );
  }

  async #connect(): Promise<void> {
    const typed = await vscode.window.showInputBox({
      title: t('Connect Tickwise'), prompt: t('Address of your Tickwise server'), placeHolder: 'https://tickwise.example.com', value: this.#server, ignoreFocusOut: true,
      validateInput: (value) => (normalizeServer(value) ? null : t('Enter a web address, for example https://tickwise.example.com.')),
    });
    const server = typed && normalizeServer(typed);
    if (!server) return;
    if (isInsecure(server) && await vscode.window.showWarningMessage(t('This address isn’t encrypted.'), { modal: true, detail: t('Your key and statistics will travel unencrypted. An https address is safer.') }, t('Continue anyway')) !== t('Continue anyway')) return;
    const way = await vscode.window.showQuickPick([
      { label: t('$(globe) Approve on the website'), detail: t('Your browser opens and you check a code.'), id: 'device' },
      { label: t('$(key) Paste an API key'), detail: t('The key is kept in VS Code’s secret storage.'), id: 'key' },
    ], { title: t('How do you want to sign in?'), ignoreFocusOut: true });
    if (!way) return;
    const key = way.id === 'key'
      ? (await vscode.window.showInputBox({ title: t('API key'), prompt: t('It starts with tw_'), password: true, ignoreFocusOut: true }))?.trim()
      : await this.#approve(server);
    if (!key) return;
    await this.#use(server, key);
  }

  /** Links the extension to the test server that `pnpm demo` starts on this computer. */
  async #connectDemo(): Promise<void> {
    const device = await new TickwiseClient({ baseUrl: DEMO.server }).startDevice('VS Code', hostname()).catch(() => null);
    if (!device) throw new Error(t('the demo server isn’t answering. Run “pnpm demo” in the project folder, then try again.'));
    await this.#context.globalState.update(`site:${DEMO.server}`, new URL(device.verification_uri).origin);
    await this.#use(DEMO.server, DEMO.key);
  }

  async #use(server: string, key: string): Promise<void> {
    await new TickwiseClient({ baseUrl: server, apiKey: () => key }).today(); // A refused key is never saved.
    await this.#config.update('serverUrl', server, vscode.ConfigurationTarget.Global);
    await this.#context.secrets.store(`apiKey:${server}`, key);
    await this.#reconnect();
    void vscode.window.setStatusBarMessage(t('$(check) Tickwise is connected'), 5_000);
  }

  #approve(server: string): Thenable<string | undefined> {
    const client = new TickwiseClient({ baseUrl: server });
    return vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Tickwise', cancellable: true }, async (progress, cancel) => {
      const device = await client.startDevice('VS Code', this.#config.get<string>('machineName')?.trim() || hostname());
      const url = approvalUrl(device.verification_uri, device.user_code);
      await this.#context.globalState.update(`site:${server}`, new URL(url).origin);
      progress.report({ message: t('check the code {0} in your browser', device.user_code) });
      await vscode.env.openExternal(vscode.Uri.parse(url, true));
      const end = Date.now() + device.expires_in * 1000;
      let wait = Math.max(1, device.interval) * 1000;
      while (!cancel.isCancellationRequested && Date.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (cancel.isCancellationRequested) return undefined;
        try { return (await client.pollDevice(device.device_code)).api_key; } catch (error) {
          if (!(error instanceof ApiError)) continue; // A network cut doesn't lose the request.
          if (error.status === 429) wait = Math.max(wait + 1000, (error.retryAfterSeconds ?? 0) * 1000);
          else if (error.status !== 428) throw error;
        }
      }
      if (!cancel.isCancellationRequested) throw new Error(t('The code has expired. Start signing in again.'));
      return undefined;
    });
  }

  async #disconnect(): Promise<void> {
    if (await vscode.window.showWarningMessage(t('Disconnect Tickwise?'), { modal: true, detail: t('The key is erased from this computer. You can also revoke it on the website.') }, t('Disconnect')) !== t('Disconnect')) return;
    await this.#context.globalState.update(`snapshot:${this.#server}`, undefined);
    await this.#context.secrets.delete(this.#secret);
    await this.#reconnect();
  }

  async #setPaused(paused: boolean): Promise<void> {
    if (paused) writeFileSync(this.#pauseFile, ''); else rmSync(this.#pauseFile, { force: true });
    this.#tracker.reset();
    this.#render();
  }

  #open(): void {
    if (this.#panel) { this.#panel.reveal(); return; }
    this.#panel = vscode.window.createWebviewPanel('tickwise.full', 'Tickwise', vscode.ViewColumn.Active, { retainContextWhenHidden: false });
    this.#panel.iconPath = vscode.Uri.joinPath(this.#context.extensionUri, 'media', 'icon.png');
    const attached = this.#attach(this.#panel.webview, true);
    this.#panel.onDidDispose(() => { attached.dispose(); this.#panel = null; });
  }

  async #openSite(path: string): Promise<void> {
    if (!this.#site) { await this.#connect(); return; }
    await vscode.env.openExternal(vscode.Uri.parse(this.#site + path, true));
  }

  async #createGoal(): Promise<void> {
    const client = this.#client();
    const metric = await vscode.window.showQuickPick([
      { label: t('My coding time'), id: 'human_time', direction: 'at_least' }, { label: t('My agents’ time'), id: 'agent_time', direction: 'at_most' }, { label: t('My agents’ cost'), id: 'ai_cost', direction: 'at_most' },
    ] as const, { title: t('New goal: what do you want to measure?') });
    if (!metric) return;
    const period = await vscode.window.showQuickPick([{ label: t('Per day'), id: 'day' }, { label: t('Per week'), id: 'week' }, { label: t('Per month'), id: 'month' }] as const, { title: t('Over which period?') });
    if (!period) return;
    const cost = metric.id === 'ai_cost';
    const read = (value: string) => Number(value.trim().replace(',', '.'));
    const typed = await vscode.window.showInputBox({
      title: metric.direction === 'at_least' ? t('At least how much?') : t('At most how much?'), prompt: cost ? t('Amount in dollars') : t('Duration in hours'), value: cost ? '20' : '10',
      validateInput: (value) => (read(value) > 0 ? null : t('Enter a number greater than zero.')),
    });
    if (typed === undefined) return;
    const amount = read(typed);
    const goal: GoalInput = {
      title: `${t('{0}: {1}', metric.label, metric.direction === 'at_least' ? t('at least') : t('at most'))} ${amount.toLocaleString(localeTag())} ${cost ? '$' : 'h'} ${period.label.toLowerCase()}`,
      metric: metric.id, direction: metric.direction, period: period.id, target: cost ? amount : Math.round(amount * 3600), project_ids: [],
    };
    await client.request('POST', '/goals', { body: goal });
    await this.#cycle(true);
  }

  async #showLog(): Promise<void> {
    const batches = this.#context.globalState.get<SentBatch[]>('sent') ?? [];
    const waiting = this.#privacy ? this.#queue.first(20).flatMap((entry) => maskEntry(entry, this.#privacy!.value) ?? []) : [];
    await showDocument(t('Recent uploads.jsonc'), [
      t('// Everything Tickwise recently sent from this computer, word for word.'),
      t('// No code, no prompts, no keystrokes. Hidden names are already hidden here.'), '',
      JSON.stringify({ en_attente: { nombre: this.#queue.size, apercu: waiting }, envois: batches }, null, 2),
    ].join('\n'));
  }

  async #diagnose(): Promise<void> {
    const state = this.#state();
    const check = async (action: () => Promise<unknown>) => { const start = Date.now(); try { await action(); return t('yes, in {0} ms', Date.now() - start); } catch (error) { return t('no: {0}', messageOf(error)); } };
    const server = this.#server;
    const [reachable, accepted] = server
      ? await Promise.all([check(() => new TickwiseClient({ baseUrl: server }).request('GET', '/health')), this.#key ? check(() => this.#client().today()) : Promise.resolve(t('no: no key'))])
      : [t('no: no address'), t('no')];
    await showDocument('Diagnostic.md', [
      t('# Tickwise diagnostics'), '',
      t('- Extension: {0}', this.#context.extension.packageJSON.version), t('- VS Code: {0}', vscode.version), t('- State: {0}', LABELS[state.status]),
      t('- Server: {0}', server || t('none')), t('- Server reachable: {0}', reachable), t('- Key accepted: {0}', accepted),
      t('- Waiting uploads: {0}', state.pending), t('- Last error: {0}', state.message || t('no error')),
      t('- Next attempt: {0}', this.#sender.retryAt > Date.now() ? t('in {0} s', Math.ceil((this.#sender.retryAt - Date.now()) / 1000)) : t('as soon as possible')),
      t('- Last read: {0}', this.#snapshot ? new Date(this.#snapshot.at).toLocaleString(localeTag()) : t('never')), '',
      t('This report doesn’t contain your key. Read it before sharing: it includes your server’s address.'),
    ].join('\n'));
  }

  /** Copilot CLI has no settings file for its export: the extension starts it, and nothing is written. */
  async #startCopilot(server: string, key: string): Promise<void> {
    const path = findCopilot();
    if (!path) throw new Error(t('Copilot CLI wasn’t found. Install it, check that “copilot” works in a terminal, then restart VS Code.'));
    const detail = [
      t('Copilot will send its tokens, models, durations and line counts to {0}, along with a few technical measurements. No prompts, no commands, no code.', server),
      t('Copilot doesn’t say which project it’s working on, so its time will show up without a project.'),
      t('Only the Copilot started here is measured. Your Tickwise key stays in this terminal and isn’t written to any file.'),
    ].join('\n\n');
    if (await vscode.window.showInformationMessage(t('Start Copilot CLI and measure it?'), { modal: true, detail }, t('Start')) !== t('Start')) return;
    // Transient: VS Code must not save this terminal, nor the key with it.
    vscode.window.createTerminal({ name: 'Copilot · Tickwise', ...copilotCommand(path), env: copilotEnv(server, key), cwd: vscode.workspace.workspaceFolders?.[0]?.uri, isTransient: true }).show();
  }

  async #linkAgent(): Promise<void> {
    const server = this.#server, key = this.#key;
    if (!server || !key) { await this.#connect(); return; }
    const choice = await vscode.window.showQuickPick([...AGENTS.map((agent) => ({ label: agent.name, detail: agent.path(), agent })), { label: 'Copilot CLI', detail: t('Starts in its own terminal'), agent: null }], { title: t('Link an agent'), placeHolder: t('Which agent do you want to measure?') });
    if (!choice) return;
    if (!choice.agent) { await this.#startCopilot(server, key); return; }
    const { name, path: find, look, link, unlink, sends } = choice.agent, path = find();
    const state = await look(path, server).catch((error) => { throw new Error(t('{0} can’t be read, so nothing was changed. {1}', path, messageOf(error))); });
    if (state.linked) {
      const next = await vscode.window.showInformationMessage(t('{0} is already linked to Tickwise.', name), { modal: true, detail: t('Settings: {0}', path) }, t('Update the key'), t('Unlink'));
      if (next === t('Unlink')) { await unlink(path); void vscode.window.showInformationMessage(t('{0} no longer sends anything to Tickwise. Restart your open sessions.', name)); }
      if (next !== t('Update the key')) return;
    } else {
      const detail = [t('Tickwise will add the OpenTelemetry export to {0}.', path), sends(server), t('Your Tickwise key will be written to this file, readable only by you.'), ...state.warnings].join('\n\n');
      if (await vscode.window.showInformationMessage(t('Link {0} to Tickwise?', name), { modal: true, detail }, t('Link')) !== t('Link')) return;
    }
    await link(path, server, key);
    void vscode.window.showInformationMessage(t('{0} is linked. Restart your open sessions to measure them.', name));
  }
}

const LABELS: Record<Status, string> = words({
  setup: 'not connected yet', loading: 'first read in progress', ok: 'up to date', offline: 'offline, nothing is lost',
  error: 'the server returned an error', auth: 'the key was refused', paused: 'paused',
});
const messageOf = (error: unknown) => (error instanceof Error ? (error.message === 'fetch failed' || error.name === 'TimeoutError' ? t('The server can’t be reached.') : error.message) : String(error));
const trackable = (document: vscode.TextDocument) => ['file', 'vscode-remote'].includes(document.uri.scheme);

/** Read-only documents: closing them never asks to save. */
const reports = new Map<string, string>();
const changedReport = new vscode.EventEmitter<vscode.Uri>();
const reportProvider: vscode.TextDocumentContentProvider = { onDidChange: changedReport.event, provideTextDocumentContent: (uri) => reports.get(uri.path) ?? '' };

async function showDocument(path: string, content: string): Promise<void> {
  const uri = vscode.Uri.from({ scheme: 'tickwise', path: `/${path}` });
  reports.set(uri.path, content);
  changedReport.fire(uri);
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: true });
}
