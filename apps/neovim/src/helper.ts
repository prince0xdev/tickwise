import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  ApiError, approvalUrl, computeDurations, dayKey, DEFAULT_PRIVACY, formatDuration, formatUsd, isInsecure, localeTag, maskEntry, normalizeServer, type Privacy, Sender, type SentBatch, type Settings, t, TickwiseClient, type Today, totalSeconds,
} from '@tickwise/core';
// The rules are the VS Code extension's: one place to read, test and change them.
import { findGit, relativeEntity } from '../../vscode/src/git.ts';
import { languageName } from '../../vscode/src/languages.ts';
import { type Change, LineCounter } from '../../vscode/src/lines.ts';
import { readText, writePrivate } from '../../vscode/src/private-file.ts';
import { Queue } from '../../vscode/src/queue.ts';
import { type Activity, categoryOf, Tracker } from '../../vscode/src/tracker.ts';

/** What Neovim says. A change holds the shape of the text, never the text: every character is already an "x". */
export type FromEditor =
  | { type: 'activity'; path: string; cwd: string; filetype: string; lines: number; line: number; column: number; write: boolean; debugging: boolean }
  | { type: 'change'; path: string; changes: Change[]; external: boolean; undo: boolean }
  | { type: 'focus'; focused: boolean }
  | { type: 'connect'; server: string; accepted?: boolean }
  | { type: 'key'; server: string; key: string; accepted?: boolean }
  | { type: 'demo' | 'cancel' | 'disconnect' | 'pause' | 'resume' | 'refresh' | 'today' | 'log' | 'open' | 'bye' };

/** What Neovim shows. */
export type ToEditor =
  | { type: 'state'; status: Status; text: string; time: string; pending: number; message: string }
  | { type: 'approve'; code: string; url: string } | { type: 'open'; url: string }
  | { type: 'insecure'; request: FromEditor }
  | { type: 'page'; title: string; lines: string[]; colors: string[]; filetype: string }
  | { type: 'say'; text: string; error: boolean };
export type Status = 'setup' | 'loading' | 'ok' | 'offline' | 'error' | 'auth' | 'paused';

export interface HelperOptions { folder: string; machine: string; exclude: string[]; emit: (message: ToEditor) => void; pid?: number }
interface Saved { server: string; key: string; site?: string }

/** Test server of `pnpm demo`. It only listens on this computer, so its key is public. */
const DEMO = { server: 'http://127.0.0.1:8000', key: 'tw_test_demo' };
const TICK = 30_000, REFRESH = 60_000, PRIVACY_AGE = 5 * 60_000, KEPT_BATCHES = 30;
/** Neovim's names, when they aren't VS Code's. */
const FILETYPES: Record<string, string> = { sh: 'shellscript', bash: 'shellscript', zsh: 'shellscript', cs: 'csharp', text: 'plaintext', '': 'plaintext', tex: 'latex', plaintex: 'latex', rst: 'restructuredtext', 'markdown.mdx': 'mdx' };
const MEASURED: ReadonlySet<FromEditor['type']> = new Set(['activity', 'change', 'focus', 'pause', 'resume']);
const messageOf = (error: unknown) => (error instanceof TypeError ? t('Le serveur est injoignable.') : error instanceof Error ? error.message : String(error));

export class Helper {
  readonly #options: HelperOptions;
  readonly #tracker = new Tracker();
  readonly #lines = new LineCounter();
  readonly #queue: Queue;
  readonly #sender: Sender;
  readonly #files: { account: string; pause: string; sent: string };
  #account: Saved | null = null;
  #privacy: { value: Privacy; at: number } | null = null;
  #today: { value: Today; zone: string; at: number } | null = null;
  #readError: { status: Status; message: string } | null = null;
  #last: Activity | null = null;
  #focused = true;
  #approval = 0;
  #timer: NodeJS.Timeout | undefined;
  /** What you do is handled in order, and never waits for the network. */
  #line: Promise<void> = Promise.resolve();

  constructor(options: HelperOptions) {
    this.#options = options;
    const at = (name: string) => join(options.folder, name);
    mkdirSync(options.folder, { recursive: true, mode: 0o700 });
    this.#files = { account: at('account.json'), pause: at('pause'), sent: at('sent.json') };
    this.#queue = new Queue(at('queue'), { pid: options.pid });
    this.#sender = new Sender({ queue: this.#queue, privacy: () => this.#getPrivacy(), send: (beats) => this.#client().sendHeartbeats(beats), onSent: (batch) => this.#remember(batch) });
  }

  async start(): Promise<void> {
    this.#line = this.#load().then(() => this.#render()); // What you do meanwhile waits for the account.
    await this.#line;
    this.#timer = setInterval(() => void this.#cycle(), TICK);
    void this.#cycle(true);
  }

  /** The last lines join the queue, which stays on disk for the next start. */
  async stop(): Promise<void> {
    clearInterval(this.#timer);
    this.#approval += 1;
    await this.#line;
    this.#leave(null);
  }

  receive(message: FromEditor): Promise<void> {
    const handled = MEASURED.has(message.type) ? this.#line.then(() => this.#handle(message)) : this.#handle(message);
    const done = handled.catch((error: unknown) => this.#say(messageOf(error), true));
    if (MEASURED.has(message.type)) this.#line = done;
    return done;
  }

  async #handle(message: FromEditor): Promise<void> {
    switch (message.type) {
      case 'activity': return this.#touch(message);
      case 'change': if (!this.#paused) this.#lines.add(message.path, message.changes, message); return;
      case 'focus': this.#focused = message.focused; if (message.focused) void this.#cycle(); return;
      case 'connect': case 'key': return this.#connect(message);
      case 'demo': return this.#connectDemo();
      case 'cancel': this.#approval += 1; return;
      case 'disconnect': await writePrivate(this.#files.account, '{}\n'); this.#approval += 1; await this.#cycle(true); return this.#say(t('Tickwise est déconnecté. La clé est effacée de ce poste.'));
      case 'pause': case 'resume': return this.#pause(message.type === 'pause');
      case 'refresh': await this.#cycle(true); return;
      case 'today': return this.#showToday();
      case 'log': return this.#showLog();
      case 'open': if (this.#account) this.#options.emit({ type: 'open', url: `${this.#account.site ?? this.#account.server}/app` }); else this.#say(t('Lance d’abord :Tickwise connect.'), true); return;
      case 'bye': return this.stop();
    }
  }

  /* Account */

  get #paused() { return existsSync(this.#files.pause); }
  /** Read again at each turn: another Neovim may have signed in or out. */
  async #load(): Promise<void> {
    const saved = await readText(this.#files.account).then((text) => JSON.parse(text || '{}') as Partial<Saved>).catch((): Partial<Saved> => ({}));
    if (saved.server === this.#account?.server && saved.key === this.#account?.key) return;
    this.#account = saved.server && saved.key ? { server: saved.server, key: saved.key, site: saved.site } : null;
    this.#privacy = this.#today = this.#readError = null;
  }

  #client(): TickwiseClient {
    const account = this.#account;
    if (!account) throw new ApiError(401, 'not_connected', t('Lance d’abord :Tickwise connect.'));
    return new TickwiseClient({ baseUrl: account.server, apiKey: () => account.key });
  }

  /** An exclusion nobody can read would let a private name through: nothing leaves until it is fixed. */
  async #getPrivacy(): Promise<Privacy> {
    for (const pattern of this.#options.exclude) try { new RegExp(pattern); } catch { throw new Error(t('L’exclusion « {0} » est illisible. Rien ne part tant qu’elle n’est pas corrigée.', pattern)); }
    let privacy = this.#privacy;
    if (!privacy || Date.now() - privacy.at > PRIVACY_AGE) {
      const account = this.#account;
      privacy = { value: { ...DEFAULT_PRIVACY, ...await this.#client().request<Privacy>('GET', '/me/privacy') }, at: Date.now() };
      // These settings belong to the account that gave them, not to the one you just switched to.
      if (account !== this.#account) return this.#getPrivacy();
      this.#privacy = privacy;
    }
    return { ...privacy.value, exclude: [...privacy.value.exclude, ...this.#options.exclude] };
  }

  async #connect(message: Extract<FromEditor, { type: 'connect' | 'key' }>): Promise<void> {
    const server = normalizeServer(message.server);
    if (!server) return this.#say(t('Écris une adresse web, par exemple https://tickwise.example.com.'), true);
    if (isInsecure(server) && !message.accepted) return this.#options.emit({ type: 'insecure', request: { ...message, server } });
    if (message.type === 'key') return this.#use({ server, key: message.key.trim() });
    const client = new TickwiseClient({ baseUrl: server });
    const device = await client.startDevice('Neovim', this.#options.machine);
    const url = new URL(approvalUrl(device.verification_uri, device.user_code));
    url.searchParams.set('pour', 'neovim');
    this.#options.emit({ type: 'approve', code: device.user_code, url: url.href });
    // Waiting for the person must not hold back what they type meanwhile.
    void this.#wait(client, { server, site: url.origin }, device, this.#approval += 1).catch((error: unknown) => this.#say(messageOf(error), true));
  }

  async #wait(client: TickwiseClient, account: Omit<Saved, 'key'>, device: { device_code: string; expires_in: number; interval: number }, turn: number): Promise<void> {
    const end = Date.now() + device.expires_in * 1000;
    let wait = Math.max(1, device.interval) * 1000;
    while (Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      if (turn !== this.#approval) return;
      try {
        const { api_key: key } = await client.pollDevice(device.device_code);
        return await this.#use({ ...account, key });
      } catch (error) {
        if (!(error instanceof ApiError)) continue; // A network cut doesn't lose the request.
        if (error.status === 429) wait = Math.max(wait + 1000, (error.retryAfterSeconds ?? 0) * 1000);
        else if (error.status !== 428) throw error;
      }
    }
    throw new Error(t('Le code a expiré. Relance :Tickwise connect.'));
  }

  async #connectDemo(): Promise<void> {
    const device = await new TickwiseClient({ baseUrl: DEMO.server }).startDevice('Neovim', this.#options.machine).catch(() => null);
    if (!device) throw new Error(t('Le serveur de démonstration ne répond pas. Lance « pnpm demo » dans le dossier du projet, puis réessaie.'));
    await this.#use({ ...DEMO, site: new URL(device.verification_uri).origin });
  }

  async #use(account: Saved): Promise<void> {
    await new TickwiseClient({ baseUrl: account.server, apiKey: () => account.key }).today(); // A refused key is never saved.
    this.#approval += 1;
    await writePrivate(this.#files.account, `${JSON.stringify(account)}\n`);
    await this.#cycle(true);
    this.#say(t('Tickwise est connecté.'));
  }

  #pause(paused: boolean): void {
    if (paused) writeFileSync(this.#files.pause, ''); else rmSync(this.#files.pause, { force: true });
    this.#tracker.reset();
    this.#render();
  }

  /* Measuring */

  async #touch({ path, cwd, filetype, lines, line, column, write, debugging }: Extract<FromEditor, { type: 'activity' }>): Promise<void> {
    const time = Date.now() / 1000;
    if (!this.#account || this.#paused || !this.#focused || !this.#tracker.isDue(path, write, time)) return;
    const git = await findGit(dirname(path));
    // Started from your home folder, its name is yours, not a project's.
    const home = `${homedir().replaceAll('\\', '/')}/`.startsWith(`${cwd.replace(/\/$/, '')}/`);
    const inside = !home && (relativeEntity(path, cwd) !== relativeEntity(path, null) || dirname(path) === cwd);
    const root = git?.root ?? (inside ? cwd : null);
    const entity = relativeEntity(path, root), language = FILETYPES[filetype] ?? filetype;
    const activity: Activity = {
      path, entity, project: root ? relativeEntity(root, null) : null, branch: git?.branch ?? null, language: language === 'plaintext' ? t('Texte') : languageName(language),
      category: categoryOf(entity, language, debugging), machine: this.#options.machine || null, editor: 'Neovim', lines, line, column, isWrite: write,
    };
    this.#leave(path);
    this.#last = activity;
    this.#queue.add(this.#tracker.record(activity, this.#lines.take(path), time));
    this.#render();
  }

  /** When you leave a file, its last lines go with it. */
  #leave(next: string | null): void {
    const last = this.#last;
    if (!last || last.path === next || this.#paused || !this.#account) return;
    const count = this.#lines.take(last.path);
    if (count.human || count.unknown) this.#queue.add(this.#tracker.record({ ...last, isWrite: false }, count, Date.now() / 1000));
  }

  /* Sending and reading */

  async #cycle(force = false): Promise<void> {
    await this.#load();
    if (this.#account) {
      const before = this.#queue.size;
      await this.#sender.flush(force);
      if (force || this.#queue.size < before || (this.#focused && Date.now() - (this.#today?.at ?? 0) >= REFRESH - 5_000)) await this.#read();
    }
    this.#render();
  }

  async #read(): Promise<void> {
    const account = this.#account;
    try {
      const client = this.#client();
      const [value, settings] = await Promise.all([client.today(), client.request<Settings>('GET', '/me/settings')]);
      if (account !== this.#account) return;
      this.#today = { value, zone: settings.timezone, at: Date.now() };
      this.#readError = null;
    } catch (error) {
      this.#readError = { status: error instanceof ApiError ? (error.status === 401 || error.status === 403 ? 'auth' : 'error') : 'offline', message: messageOf(error) };
    }
  }

  #remember(batch: SentBatch): void {
    let kept: SentBatch[] = [];
    try { kept = JSON.parse(readFileSync(this.#files.sent, 'utf8')) as SentBatch[]; } catch { /* Nothing sent yet. */ }
    writeFileSync(this.#files.sent, JSON.stringify([batch, ...kept].slice(0, KEPT_BATCHES)), { mode: 0o600 });
  }

  /* Display */

  #status(): Status {
    if (!this.#account) return 'setup';
    if (this.#paused) return 'paused';
    if (this.#sender.state !== 'ok') return this.#sender.state;
    return this.#readError?.status ?? (this.#today ? 'ok' : 'loading');
  }

  /** Yesterday doesn't count for today: a total from another day isn't shown. */
  #current(): Today | null { return this.#today && dayKey(Date.now() / 1000, this.#today.zone) === this.#today.value.date ? this.#today.value : null; }
  #time(): string {
    const zone = this.#today?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, day = dayKey(Date.now() / 1000, zone);
    const waiting = totalSeconds(computeDurations(this.#queue.entries.map((entry) => entry.beat).filter((beat) => dayKey(beat.time, zone) === day)));
    return formatDuration((this.#current()?.totals.human_seconds ?? 0) + waiting);
  }

  #render(): void {
    const status = this.#status(), time = this.#time();
    const text = { setup: t('Tickwise : à connecter'), loading: 'Tickwise', ok: time, offline: t('{0} hors ligne', time), error: t('{0} erreur', time), auth: t('Tickwise : à reconnecter'), paused: t('{0} en pause', time) }[status];
    this.#options.emit({ type: 'state', status, text, time, pending: this.#queue.size, message: this.#sender.message || this.#readError?.message || '' });
  }

  async #showToday(): Promise<void> {
    if (!this.#account) return this.#say(t('Lance d’abord :Tickwise connect.'), true);
    await this.#cycle(true);
    const today = this.#current(), lines: string[] = [], colors: string[] = [];
    const line = (text: string, color = '') => { lines.push(text); colors.push(color); };
    const row = (label: string, value: string, color = '') => line(`  ${label.padEnd(34)}${value.padStart(10)}`, color);
    row(t('Ton temps de code'), this.#time(), 'TickwiseHuman');
    if (today) {
      row(t('Temps des agents'), formatDuration(today.totals.agent_seconds), 'TickwiseAgent');
      row(t('Coût IA estimé'), formatUsd(today.totals.ai_cost_usd), 'TickwiseAgent');
      const goals = today.goals.length ? await this.#client().goals().then(({ data }) => data, () => []) : [];
      const section = (title: string, items: [string, string][]) => { if (items.length) { line(''); line(title, 'Title'); for (const [label, value] of items) row([...label].slice(0, 33).join(''), value); } };
      section(t('Projets'), today.projects.filter((item) => item.human_seconds > 0).slice(0, 5).map((item) => [item.label, formatDuration(item.human_seconds)]));
      section(t('Langages'), today.languages.filter((item) => item.human_seconds > 0).slice(0, 5).map((item) => [item.label, formatDuration(item.human_seconds)]));
      section(t('Objectifs'), today.goals.flatMap((goal) => { const title = goals.find((item) => item.id === goal.goal_id)?.title; return title ? [[title, goal.ratio.toLocaleString(localeTag(), { style: 'percent' })] as [string, string]] : []; }));
    }
    const { message, state } = this.#sender;
    if (this.#queue.size) { line(''); line(t('{0} envoi{1} en attente sur ce poste', this.#queue.size, this.#queue.size > 1 ? 's' : '')); }
    const problem = state === 'ok' ? this.#readError?.message : message;
    if (problem) { line(''); line(problem, 'WarningMsg'); }
    this.#options.emit({ type: 'page', title: t('Aujourd’hui'), lines, colors, filetype: '' });
  }

  async #showLog(): Promise<void> {
    const sent: unknown = await readText(this.#files.sent).then((text) => JSON.parse(text || '[]') as unknown).catch(() => []);
    const privacy = this.#privacy && await this.#getPrivacy().catch(() => null);
    const waiting = privacy ? this.#queue.first(20).flatMap((entry) => maskEntry(entry, privacy) ?? []) : [];
    this.#options.emit({ type: 'page', title: t('Derniers envois'), colors: [], filetype: 'jsonc', lines: [
      t('// Tout ce que Tickwise a envoyé récemment depuis ce poste, mot pour mot.'), t('// Ni code, ni prompt, ni frappe. Les noms masqués le sont déjà ici.'), '',
      ...JSON.stringify({ en_attente: { nombre: this.#queue.size, apercu: waiting }, envois: sent }, null, 2).split('\n'),
    ] });
  }

  #say(text: string, error = false): void { this.#options.emit({ type: 'say', text, error }); }
}
