import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import * as vscode from 'vscode';
import {
  addDays, ApiError, computeDurations, dayKey, DEFAULT_PRIVACY, formatDuration, formatUsd, TickwiseClient, totalSeconds,
  type GoalInput, type Privacy, type Settings,
} from '@tickwise/core';
import { inspect, link, readSettings, settingsPath, unlink } from './claude-settings.ts';
import { findGit, relativeEntity, type GitInfo } from './git.ts';
import { LineCounter } from './lines.ts';
import { Queue } from './queue.ts';
import { maskEntry, Sender, type SentBatch } from './sender.ts';
import { approvalUrl, isInsecure, normalizeServer } from './server.ts';
import { categoryOf, Tracker, type Activity } from './tracker.ts';
import { cleanLayout, parseMessage, type Report, type Snapshot, type Status, type ToHost, type ViewState } from './view.ts';
import { page } from './webview/page.ts';

/** Serveur de test de `pnpm demo`. Il n'écoute que sur ce poste, donc sa clé est publique. */
const DEMO = { server: 'http://127.0.0.1:8000', key: 'tw_test_demo' };
const TICK = 30_000, REFRESH = 60_000, PRIVACY_AGE = 5 * 60_000, KEPT_BATCHES = 30;

export function activate(context: vscode.ExtensionContext): void {
  const app = new App(context);
  context.subscriptions.push(app);
}

class App implements vscode.Disposable {
  readonly #context: vscode.ExtensionContext;
  readonly #tracker = new Tracker();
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
    this.#bar.name = 'Tickwise : temps du jour';
    this.#snapshot = context.globalState.get<Snapshot>(`snapshot:${this.#server}`) ?? null;
    this.#ready = this.#loadKey();
    this.#render();
    this.#bar.show();
    this.#listen();
    this.#register();
    void this.#ready.then(() => this.#cycle(true));
    const timer = setInterval(() => void this.#cycle(), TICK);
    this.#disposables.push(this.#bar, { dispose: () => clearInterval(timer) });
  }

  dispose(): void { for (const item of this.#disposables) item.dispose(); }

  /* Réglages et connexion */

  get #config() { return vscode.workspace.getConfiguration('tickwise'); }
  get #server() { return normalizeServer(this.#config.get<string>('serverUrl') ?? '') ?? ''; }
  get #site() { return this.#context.globalState.get<string>(`site:${this.#server}`) ?? this.#server; }
  get #paused() { return existsSync(this.#pauseFile); }
  // Une clé par serveur : changer d'adresse n'envoie jamais la clé d'un autre.
  get #secret() { return `apiKey:${this.#server}`; }
  async #loadKey() { this.#key = this.#server ? await this.#context.secrets.get(this.#secret) : undefined; }

  #client(): TickwiseClient {
    const server = this.#server, key = this.#key;
    if (!server || !key) throw new ApiError(401, 'not_connected', 'Connecte d’abord Tickwise à ton serveur.');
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
      window.onDidChangeWindowState(({ focused }) => { if (focused) void this.#cycle(); }),
      this.#context.secrets.onDidChange(() => void this.#reconnect()),
    );
  }

  #changed({ document, contentChanges, reason }: vscode.TextDocumentChangeEvent): void {
    if (!trackable(document) || !contentChanges.length) return;
    const changes = contentChanges.map(({ text, range }) => ({ text, removedLines: range.end.line - range.start.line, startLine: range.start.line }));
    const version = document.version;
    let saved = false;
    const onSave = vscode.workspace.onDidSaveTextDocument((other) => { saved ||= other === document; });
    // Un fichier réécrit sur le disque par un autre programme reste « non modifié » après son rechargement.
    setTimeout(() => {
      onSave.dispose();
      const external = !document.isDirty && !saved && document.version === version;
      this.#lines.add(document.uri.fsPath, changes, { external, undo: reason !== undefined });
      if (!external) void this.#touch(document, false);
    }, 60);
  }

  /** En quittant un fichier, ses dernières lignes partent avec lui. */
  #leave(next: vscode.TextDocument): void {
    const last = this.#lastActivity;
    if (!last || last.path === next.uri.fsPath || this.#paused || !this.#key) return;
    const count = this.#lines.take(last.path);
    if (count.human || count.unknown) this.#queue.add(this.#tracker.record({ ...last, isWrite: false }, count, Date.now() / 1000));
  }

  async #touch(document: vscode.TextDocument, isWrite: boolean): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    // Rien n'est compté si la fenêtre n'a pas le focus ou si le fichier n'est pas devant toi.
    if (!this.#key || !editor || editor.document !== document || !vscode.window.state.focused || !trackable(document)) return;
    const path = document.uri.fsPath, time = Date.now() / 1000;
    if (!this.#tracker.isDue(path, isWrite, time) || this.#paused) return;
    const line = editor.selection.active.line + 1, column = editor.selection.active.character + 1;
    const git = await this.#gitOf(path);
    if (!this.#tracker.isDue(path, isWrite, time)) return;
    const root = git?.root ?? vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath ?? null;
    const entity = relativeEntity(path, root);
    const machine = this.#config.get<string>('machineName')?.trim() || hostname();
    this.#lastActivity = {
      path, entity, project: root ? relativeEntity(root, null) : null, branch: git?.branch ?? null, language: languageName(document.languageId),
      category: categoryOf(entity, document.languageId, vscode.debug.activeDebugSession !== undefined),
      machine, editor: vscode.env.appName.includes('Visual Studio Code') ? 'VS Code' : vscode.env.appName, lines: document.lineCount, line, column, isWrite,
    };
    this.#queue.add(this.#tracker.record(this.#lastActivity, this.#lines.take(path), time));
    this.#render();
  }

  #gitOf(path: string): Promise<GitInfo | null> {
    const folder = dirname(path), known = this.#git.get(folder);
    if (known && Date.now() - known.at < 5_000) return known.info;
    const info = findGit(folder);
    this.#git.set(folder, { at: Date.now(), info });
    return info;
  }

  /* Envoi et lecture */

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
        // Un détail en plus : s'il manque, les autres chiffres s'affichent quand même.
        project_id ? client.request<Snapshot['branches']>('GET', '/stats/breakdown', { query: { ...day, by: 'branch', project_id } }).catch(() => undefined) : undefined,
      ]);
      if (server !== this.#server) return;
      this.#snapshot = { today, goals: goals.data, ai, sessions: sessions.data, files, branches, timezone: settings.timezone, at: Date.now() };
      this.#readError = null;
      await this.#context.globalState.update(`snapshot:${server}`, this.#snapshot);
    } catch (error) {
      const status = error instanceof ApiError ? (error.status === 401 || error.status === 403 ? 'auth' : 'error') : 'offline';
      this.#readError = { status, message: messageOf(error) };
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

  /** Temps mesuré ici depuis le dernier envoi. Il s'ajoute au dernier total connu. */
  #extraSeconds(): number {
    const zone = this.#snapshot?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    const day = dayKey(Date.now() / 1000, zone);
    return totalSeconds(computeDurations(this.#queue.entries.map((entry) => entry.beat).filter((beat) => dayKey(beat.time, zone) === day)));
  }

  #state(): ViewState {
    // Hier ne compte pas pour aujourd'hui : un total d'un autre jour n'est pas affiché.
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
    const text = { setup: 'Connecter Tickwise', loading: 'Tickwise', ok: time, offline: time, error: time, auth: 'Reconnecter Tickwise', paused: `${time} en pause` }[status];
    this.#bar.text = `$(${icon}) ${text}`;
    this.#bar.command = status === 'setup' || status === 'auth' ? 'tickwise.connect' : 'tickwise.widgets.focus';
    this.#bar.backgroundColor = status === 'auth' ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
    this.#bar.accessibilityInformation = { label: `Tickwise, ${LABELS[status]}, ${text}` };
    this.#bar.tooltip = this.#tooltip(state, time);
    void vscode.commands.executeCommand('setContext', 'tickwise.paused', status === 'paused');
    void vscode.commands.executeCommand('setContext', 'tickwise.connected', status !== 'setup');
    for (const view of this.#views) void view.postMessage(state);
  }

  #tooltip({ status, message, pending, snapshot }: ViewState, time: string): vscode.MarkdownString {
    const text = new vscode.MarkdownString();
    if (status !== 'setup') text.appendMarkdown(`**${time} de code aujourd’hui**\n\n`);
    if (snapshot) {
      for (const project of snapshot.today.projects.slice(0, 4)) text.appendText(`${project.label} : ${formatDuration(project.human_seconds)}`).appendMarkdown('\n\n');
      text.appendText(`Agents : ${formatDuration(snapshot.today.totals.agent_seconds)}, ${formatUsd(snapshot.today.totals.ai_cost_usd)} estimés`).appendMarkdown('\n\n');
    }
    text.appendText(LABELS[status] + (message && status !== 'ok' && status !== 'paused' ? `. ${message}` : ''));
    if (pending) text.appendMarkdown('\n\n').appendText(`${pending} envoi${pending > 1 ? 's' : ''} en attente sur ce poste`);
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
      try { await action(); } catch (error) { void vscode.window.showErrorMessage(`Tickwise : ${messageOf(error)}`); }
    });
    this.#disposables.push(
      vscode.workspace.registerTextDocumentContentProvider('tickwise', reportProvider),
      command('connect', () => this.#connect()), command('demo', () => this.#connectDemo()), command('disconnect', () => this.#disconnect()),
      command('pause', () => this.#setPaused(true)), command('resume', () => this.#setPaused(false)),
      command('open', () => this.#open()), command('site', () => this.#openSite('/app')), command('assistant', () => this.#openSite('/app/assistant')), command('journal', () => this.#openSite('/app/journal')),
      command('project', () => { const id = this.#snapshot?.today.current_project?.id; return this.#openSite(id ? `/app/projets/${encodeURIComponent(id)}` : '/app/projets'); }),
      command('goal', () => this.#createGoal()), command('refresh', () => this.#cycle(true)),
      command('log', () => this.#showLog()), command('diagnostic', () => this.#diagnose()), command('linkAgent', () => this.#linkAgent()),
      vscode.window.registerWebviewViewProvider('tickwise.widgets', {
        resolveWebviewView: (view) => { const attached = this.#attach(view.webview, false); view.onDidDispose(() => attached.dispose()); },
      }),
    );
  }

  async #connect(): Promise<void> {
    const typed = await vscode.window.showInputBox({
      title: 'Connecter Tickwise', prompt: 'Adresse de ton serveur Tickwise', placeHolder: 'https://tickwise.example.com', value: this.#server, ignoreFocusOut: true,
      validateInput: (value) => (normalizeServer(value) ? null : 'Écris une adresse web, par exemple https://tickwise.example.com.'),
    });
    const server = typed && normalizeServer(typed);
    if (!server) return;
    if (isInsecure(server) && await vscode.window.showWarningMessage('Cette adresse n’est pas chiffrée.', { modal: true, detail: 'Ta clé et tes statistiques passeront en clair sur le réseau. Préfère une adresse en https.' }, 'Continuer quand même') !== 'Continuer quand même') return;
    const way = await vscode.window.showQuickPick([
      { label: '$(globe) Approuver sur le site', detail: 'Le navigateur s’ouvre, tu vérifies un code.', id: 'device' },
      { label: '$(key) Coller une clé API', detail: 'La clé est gardée dans le coffre de VS Code.', id: 'key' },
    ], { title: 'Comment te connecter ?', ignoreFocusOut: true });
    if (!way) return;
    const key = way.id === 'key'
      ? (await vscode.window.showInputBox({ title: 'Clé API', prompt: 'Elle commence par tw_', password: true, ignoreFocusOut: true }))?.trim()
      : await this.#approve(server);
    if (!key) return;
    await this.#use(server, key);
  }

  /** Relie l'extension au serveur de test que `pnpm demo` lance sur ce poste. */
  async #connectDemo(): Promise<void> {
    const device = await new TickwiseClient({ baseUrl: DEMO.server }).startDevice('VS Code', hostname()).catch(() => null);
    if (!device) throw new Error('le serveur de démonstration ne répond pas. Lance « pnpm demo » dans le dossier du projet, puis réessaie.');
    await this.#context.globalState.update(`site:${DEMO.server}`, new URL(device.verification_uri).origin);
    await this.#use(DEMO.server, DEMO.key);
  }

  async #use(server: string, key: string): Promise<void> {
    await new TickwiseClient({ baseUrl: server, apiKey: () => key }).today(); // Une clé refusée n'est jamais enregistrée.
    await this.#config.update('serverUrl', server, vscode.ConfigurationTarget.Global);
    await this.#context.secrets.store(`apiKey:${server}`, key);
    await this.#reconnect();
    void vscode.window.setStatusBarMessage('$(check) Tickwise est connecté', 5_000);
  }

  #approve(server: string): Thenable<string | undefined> {
    const client = new TickwiseClient({ baseUrl: server });
    return vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Tickwise', cancellable: true }, async (progress, cancel) => {
      const device = await client.startDevice('VS Code', this.#config.get<string>('machineName')?.trim() || hostname());
      const url = approvalUrl(device.verification_uri, device.user_code);
      await this.#context.globalState.update(`site:${server}`, new URL(url).origin);
      progress.report({ message: `vérifie le code ${device.user_code} dans ton navigateur` });
      await vscode.env.openExternal(vscode.Uri.parse(url, true));
      const end = Date.now() + device.expires_in * 1000;
      let wait = Math.max(1, device.interval) * 1000;
      while (!cancel.isCancellationRequested && Date.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, wait));
        if (cancel.isCancellationRequested) return undefined;
        try { return (await client.pollDevice(device.device_code)).api_key; } catch (error) {
          if (!(error instanceof ApiError)) continue; // Une coupure réseau ne perd pas la demande.
          if (error.status === 429) wait = Math.max(wait + 1000, (error.retryAfterSeconds ?? 0) * 1000);
          else if (error.status !== 428) throw error;
        }
      }
      if (!cancel.isCancellationRequested) throw new Error('Le code a expiré. Relance la connexion.');
      return undefined;
    });
  }

  async #disconnect(): Promise<void> {
    if (await vscode.window.showWarningMessage('Déconnecter Tickwise ?', { modal: true, detail: 'La clé est effacée de ce poste. Tu peux aussi la révoquer sur le site.' }, 'Déconnecter') !== 'Déconnecter') return;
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
      { label: 'Mon temps de code', id: 'human_time', direction: 'at_least' }, { label: 'Le temps de mes agents', id: 'agent_time', direction: 'at_most' }, { label: 'Le coût de mes agents', id: 'ai_cost', direction: 'at_most' },
    ] as const, { title: 'Nouvel objectif : que veux-tu mesurer ?' });
    if (!metric) return;
    const period = await vscode.window.showQuickPick([{ label: 'Par jour', id: 'day' }, { label: 'Par semaine', id: 'week' }, { label: 'Par mois', id: 'month' }] as const, { title: 'Sur quelle période ?' });
    if (!period) return;
    const cost = metric.id === 'ai_cost';
    const read = (value: string) => Number(value.trim().replace(',', '.'));
    const typed = await vscode.window.showInputBox({
      title: metric.direction === 'at_least' ? 'Combien au moins ?' : 'Combien au plus ?', prompt: cost ? 'Montant en dollars' : 'Durée en heures', value: cost ? '20' : '10',
      validateInput: (value) => (read(value) > 0 ? null : 'Écris un nombre plus grand que zéro.'),
    });
    if (typed === undefined) return;
    const amount = read(typed);
    const goal: GoalInput = {
      title: `${metric.label} : ${metric.direction === 'at_least' ? 'au moins' : 'au plus'} ${amount.toLocaleString('fr-FR')} ${cost ? '$' : 'h'} ${period.label.toLowerCase()}`,
      metric: metric.id, direction: metric.direction, period: period.id, target: cost ? amount : Math.round(amount * 3600), project_ids: [],
    };
    await client.request('POST', '/goals', { body: goal });
    await this.#cycle(true);
  }

  async #showLog(): Promise<void> {
    const batches = this.#context.globalState.get<SentBatch[]>('sent') ?? [];
    const waiting = this.#privacy ? this.#queue.first(20).flatMap((entry) => maskEntry(entry, this.#privacy!.value) ?? []) : [];
    await showDocument('Derniers envois.jsonc', [
      '// Tout ce que Tickwise a envoyé récemment depuis ce poste, mot pour mot.',
      '// Ni code, ni prompt, ni frappe. Les noms masqués le sont déjà ici.', '',
      JSON.stringify({ en_attente: { nombre: this.#queue.size, apercu: waiting }, envois: batches }, null, 2),
    ].join('\n'));
  }

  async #diagnose(): Promise<void> {
    const state = this.#state();
    const check = async (action: () => Promise<unknown>) => { const start = Date.now(); try { await action(); return `oui, en ${Date.now() - start} ms`; } catch (error) { return `non : ${messageOf(error)}`; } };
    const server = this.#server;
    const [reachable, accepted] = server
      ? await Promise.all([check(() => new TickwiseClient({ baseUrl: server }).request('GET', '/health')), this.#key ? check(() => this.#client().today()) : Promise.resolve('non : aucune clé')])
      : ['non : aucune adresse', 'non'];
    await showDocument('Diagnostic.md', [
      '# Diagnostic Tickwise', '',
      `- Extension : ${this.#context.extension.packageJSON.version}`, `- VS Code : ${vscode.version}`, `- État : ${LABELS[state.status]}`,
      `- Serveur : ${server || 'aucun'}`, `- Serveur joignable : ${reachable}`, `- Clé acceptée : ${accepted}`,
      `- Envois en attente : ${state.pending}`, `- Dernière erreur : ${state.message || 'aucune'}`,
      `- Prochain essai : ${this.#sender.retryAt > Date.now() ? `dans ${Math.ceil((this.#sender.retryAt - Date.now()) / 1000)} s` : 'dès que possible'}`,
      `- Dernière lecture : ${this.#snapshot ? new Date(this.#snapshot.at).toLocaleString('fr-FR') : 'jamais'}`, '',
      'Ce rapport ne contient pas ta clé. Relis-le avant de le partager : il contient l’adresse de ton serveur.',
    ].join('\n'));
  }

  async #linkAgent(): Promise<void> {
    const server = this.#server, key = this.#key;
    if (!server || !key) { await this.#connect(); return; }
    const path = settingsPath();
    const state = inspect(await readSettings(path).catch((error) => { throw new Error(`${path} est illisible, rien n’a été changé. ${messageOf(error)}`); }), server);
    if (state.linked) {
      const choice = await vscode.window.showInformationMessage('Claude Code est déjà relié à Tickwise.', { modal: true, detail: `Réglages : ${path}` }, 'Mettre à jour la clé', 'Délier');
      if (choice === 'Délier') { await unlink(path); void vscode.window.showInformationMessage('Claude Code n’envoie plus rien à Tickwise. Relance tes sessions ouvertes.'); }
      if (choice !== 'Mettre à jour la clé') return;
    } else {
      const detail = [
        `Tickwise va ajouter l’export OpenTelemetry dans ${path}.`,
        `Claude Code enverra ses sessions, ses tokens et ses coûts à ${server}. Ni prompt, ni réponse, ni code.`,
        'Ta clé Tickwise sera écrite dans ce fichier, lisible par toi seul.',
        state.otherEndpoint ? `Attention : cet export part aujourd’hui vers ${state.otherEndpoint}. Il sera remplacé.` : '',
        state.sendsContent.length ? `Attention : ${state.sendsContent.join(', ')} est actif dans ce fichier. Du contenu partirait aussi. Retire-le avant de continuer.` : '',
      ].filter(Boolean).join('\n\n');
      if (await vscode.window.showInformationMessage('Relier Claude Code à Tickwise ?', { modal: true, detail }, 'Relier') !== 'Relier') return;
    }
    await link(path, server, key);
    void vscode.window.showInformationMessage('Claude Code est relié. Tes prochaines sessions apparaîtront dans Tickwise.');
  }
}

const LABELS: Record<Status, string> = {
  setup: 'pas encore connecté', loading: 'première lecture en cours', ok: 'à jour', offline: 'hors ligne, rien n’est perdu',
  error: 'le serveur a répondu une erreur', auth: 'la clé est refusée', paused: 'en pause',
};
const messageOf = (error: unknown) => (error instanceof Error ? (error.message === 'fetch failed' || error.name === 'TimeoutError' ? 'Le serveur est injoignable.' : error.message) : String(error));
const trackable = (document: vscode.TextDocument) => ['file', 'vscode-remote'].includes(document.uri.scheme);

const NAMES: Record<string, string> = {
  typescript: 'TypeScript', typescriptreact: 'TypeScript', javascript: 'JavaScript', javascriptreact: 'JavaScript', php: 'PHP', python: 'Python', css: 'CSS', scss: 'SCSS',
  html: 'HTML', json: 'JSON', jsonc: 'JSON', yaml: 'YAML', markdown: 'Markdown', sql: 'SQL', csharp: 'C#', cpp: 'C++', go: 'Go', rust: 'Rust', shellscript: 'Shell', blade: 'Blade', vue: 'Vue', plaintext: 'Texte',
};
const languageName = (id: string) => NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

/** Documents en lecture seule : les fermer ne demande jamais d'enregistrer. */
const reports = new Map<string, string>();
const changedReport = new vscode.EventEmitter<vscode.Uri>();
const reportProvider: vscode.TextDocumentContentProvider = { onDidChange: changedReport.event, provideTextDocumentContent: (uri) => reports.get(uri.path) ?? '' };

async function showDocument(path: string, content: string): Promise<void> {
  const uri = vscode.Uri.from({ scheme: 'tickwise', path: `/${path}` });
  reports.set(uri.path, content);
  changedReport.fire(uri);
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(uri), { preview: true });
}
