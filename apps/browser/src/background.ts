import { addEnglish, ApiError, approvalUrl, type Backoff, type Breakdown, DEFAULT_PRIVACY, type Entry, pickLocale, type Privacy, readLocaleFrom, Sender, type SentBatch, type Settings, t, TickwiseClient } from '@tickwise/core';
import { Collector } from './collector.ts';
import { ENGLISH } from './english.ts';
import { Queue } from './queue.ts';
import { measuredSite, originOf, serverOrigin, visitOf } from './sites.ts';
import { DEMO, type Answer, type Message, type Snapshot, type State, type Status, type Want } from './view.ts';

addEnglish(ENGLISH);
readLocaleFrom(() => pickLocale(chrome.i18n.getUILanguage()));

const IDLE_SECONDS = 120, FRESH = 60_000, PRIVACY_AGE = 5 * 60_000, KEPT_BATCHES = 20;
interface Device { server: string; device_code: string; user_code: string; end: number; interval: number }
/** Gardé sur ce poste, jamais synchronisé entre navigateurs. */
interface Saved {
  server: string; key: string; site: string; sites: string[]; machine: string; paused: boolean;
  queue: readonly Entry[]; sent: SentBatch[]; snapshot: Snapshot | null; device: Device | null; backoff: Backoff | null; want: Want | null;
}
const EMPTY: Saved = { server: '', key: '', site: '', sites: [], machine: '', paused: false, queue: [], sent: [], snapshot: null, device: null, backoff: null, want: null };

/** Le navigateur peut arrêter ce moteur à tout moment. Tout ce qui compte est donc écrit aussitôt. */
class Engine {
  #saved: Saved;
  #blocked: string[] = [];
  #problem: { status: Status; message: string } | null = null;
  #privacy: { value: Privacy; at: number } | null = null;
  #polling = false;
  #refreshing: Promise<void> | null = null;
  readonly #collector = new Collector();
  readonly #queue: Queue;
  readonly #sender: Sender;
  readonly #browser = browserName();

  constructor(saved: Saved) {
    this.#saved = saved;
    this.#queue = new Queue(saved.queue, (queue) => this.#save({ queue }));
    this.#sender = new Sender({
      queue: this.#queue, privacy: () => this.#getPrivacy(), send: (beats) => this.#client().sendHeartbeats(beats), resume: saved.backoff ?? undefined,
      onSent: (batch) => this.#save({ sent: [batch, ...this.#saved.sent].slice(0, KEPT_BATCHES) }),
    });
  }

  async start(): Promise<void> {
    if (!await chrome.alarms.get('tick')) await chrome.alarms.create('tick', { periodInMinutes: 1 });
    await this.#checkAccess();
    if (this.#saved.device) void this.#poll();
    this.#show();
  }

  /* Collecte */

  /** Regarde l'onglet actif. Le navigateur ne donne son adresse que pour les sites autorisés. */
  async touch(): Promise<void> {
    const visit = this.#saved.key && !this.#saved.paused ? await this.#visit() : null;
    if (!visit) this.#collector.reset();
    const entry = visit && this.#collector.record(visit, { editor: this.#browser, machine: this.#saved.machine || null }, Date.now() / 1000);
    if (entry) this.#queue.add(entry);
    this.#badge(Boolean(visit));
  }

  async #visit() {
    if (await chrome.idle.queryState(IDLE_SECONDS) !== 'active') return null;
    const frame = await chrome.windows.getLastFocused().catch(() => null);
    if (!frame?.focused || frame.incognito) return null;
    const [tab] = await chrome.tabs.query({ active: true, windowId: frame.id });
    return tab?.url && !tab.incognito ? visitOf(tab.url, this.#saved.sites) : null;
  }

  async tick(): Promise<void> {
    await this.touch();
    await this.#send();
  }

  async #send(force = false): Promise<void> {
    if (!this.#saved.key) return;
    await this.#sender.flush(force);
    if (JSON.stringify(this.#saved.backoff) !== JSON.stringify(this.#sender.backoff)) this.#save({ backoff: this.#sender.backoff });
    this.#show();
  }

  async #getPrivacy(): Promise<Privacy> {
    if (!this.#privacy || Date.now() - this.#privacy.at > PRIVACY_AGE) this.#privacy = { value: { ...DEFAULT_PRIVACY, ...await this.#client().request<Privacy>('GET', '/me/privacy') }, at: Date.now() };
    return this.#privacy.value;
  }

  /* Messages de la fenêtre et de la page de réglages */

  async answer(message: Message): Promise<State> {
    if (message.type === 'want') this.#save({ want: message.want });
    else if (message.type === 'go') await this.settle();
    else if (message.type === 'forget') this.#save({ want: null });
    else if (message.type === 'removeSite') await this.#removeSite(message.site);
    else if (message.type === 'pause') { this.#save({ paused: message.paused }); await this.touch(); }
    else if (message.type === 'machine') this.#save({ machine: message.name.trim().slice(0, 100) });
    else if (message.type === 'cancel') this.#save({ device: null });
    else if (message.type === 'disconnect') await this.#disconnect();
    else if (message.type === 'refresh') { await this.touch(); await this.#send(true); await this.#refresh(true); }
    else void this.#refresh();
    if (message.type !== 'state') this.#show(); // Une autre fenêtre de Tickwise peut être ouverte.
    return this.state();
  }

  /** Finit ce qui attendait l'accord du navigateur. Peut être appelé deux fois sans effet double. */
  async settle(): Promise<void> {
    const { want } = this.#saved;
    if (want) {
      const origins = want.type === 'site' ? want.sites.map(originOf) : [serverOrigin(want.server)];
      if (!await chrome.permissions.contains({ origins })) return;
      this.#save({ want: null });
      if (want.type === 'site') this.#save({ sites: [...new Set([...this.#saved.sites, ...want.sites])].sort() });
      else if (want.key) await this.#use(want.server, want.key);
      else await this.#ask(want.server);
    }
    await this.#checkAccess();
    await this.touch();
    this.#show();
  }

  async #removeSite(site: string): Promise<void> {
    this.#save({ sites: this.#saved.sites.filter((item) => item !== site) });
    await this.#release(site, originOf(site));
    await this.#checkAccess();
    await this.touch();
  }

  /** Rend l'accès au navigateur, sauf s'il sert encore à un autre site ou au serveur. */
  async #release(host: string, origin: string): Promise<void> {
    const { server, sites } = this.#saved;
    if (measuredSite(host, sites) || (server && new URL(server).hostname === host)) return;
    await chrome.permissions.remove({ origins: [origin] }).catch(() => false);
  }

  /** Un accès retiré dans les réglages du navigateur se voit dans la fenêtre. */
  async #checkAccess(): Promise<void> {
    const allowed = await Promise.all(this.#saved.sites.map((site) => chrome.permissions.contains({ origins: [originOf(site)] })));
    this.#blocked = this.#saved.sites.filter((_, index) => !allowed[index]);
  }
  async accessChanged(): Promise<void> { await this.#checkAccess(); await this.touch(); this.#show(); }

  /* Connexion */

  async #ask(server: string): Promise<void> {
    const { os } = await chrome.runtime.getPlatformInfo();
    const names: Partial<Record<typeof os, string>> = { win: 'Windows', mac: 'macOS', linux: 'Linux', cros: 'ChromeOS', android: 'Android' };
    const device = await new TickwiseClient({ baseUrl: server }).startDevice(this.#browser, this.#saved.machine || names[os] || os);
    const url = new URL(approvalUrl(device.verification_uri, device.user_code));
    url.searchParams.set('pour', 'navigateur');
    this.#save({ site: url.origin, device: { server, device_code: device.device_code, user_code: device.user_code, end: Date.now() + device.expires_in * 1000, interval: Math.max(1, device.interval) } });
    this.#problem = null;
    await chrome.tabs.create({ url: url.toString() });
    void this.#poll();
  }

  async #poll(): Promise<void> {
    if (this.#polling) return;
    this.#polling = true;
    try {
      let wait = (this.#saved.device?.interval ?? 1) * 1000;
      while (this.#saved.device) {
        const device = this.#saved.device;
        if (Date.now() > device.end) throw new Error(t('Le code a expiré. Relance la connexion.'));
        await new Promise((resolve) => setTimeout(resolve, wait));
        await chrome.alarms.get('tick'); // Un appel au navigateur garde le moteur éveillé.
        if (this.#saved.device?.device_code !== device.device_code) continue;
        try {
          const { api_key } = await new TickwiseClient({ baseUrl: device.server }).pollDevice(device.device_code);
          this.#save({ device: null });
          await this.#use(device.server, api_key, this.#saved.site);
        } catch (error) {
          if (!(error instanceof ApiError)) continue; // Une coupure réseau ne perd pas la demande.
          if (error.status === 429) wait = Math.max(wait + 1000, (error.retryAfterSeconds ?? 0) * 1000);
          else if (error.status !== 428) throw error;
        }
      }
    } catch (error) {
      this.#save({ device: null });
      this.#problem = { status: 'error', message: messageOf(error) };
    } finally { this.#polling = false; }
    this.#show();
  }

  async #use(server: string, key: string, site = ''): Promise<void> {
    const client = new TickwiseClient({ baseUrl: server, apiKey: () => key });
    await client.today(); // Une clé refusée n'est jamais enregistrée.
    if (server === DEMO.server && !site) site = await client.startDevice(this.#browser, 'demo').then((device) => new URL(device.verification_uri).origin, () => '');
    if (this.#saved.server && this.#saved.server !== server) this.#queue.clear(); // Une activité ne change jamais de serveur.
    this.#save({ server, key, site: site || new URL(server).origin, device: null, snapshot: null });
    this.#privacy = null; this.#problem = null;
    await this.touch();
    await this.#send(true);
    await this.#refresh(true);
  }

  async #disconnect(): Promise<void> {
    const { server } = this.#saved;
    this.#queue.clear();
    this.#save({ server: '', key: '', site: '', snapshot: null, sent: [], device: null, backoff: null });
    this.#privacy = null; this.#problem = null;
    if (server) await this.#release(new URL(server).hostname, serverOrigin(server));
    await this.touch();
  }

  /* Lecture */

  #refresh(force = false): Promise<void> {
    if (!this.#saved.key || (!force && Date.now() - (this.#saved.snapshot?.at ?? 0) < FRESH)) return Promise.resolve();
    return this.#refreshing ??= this.#read().finally(() => { this.#refreshing = null; this.#show(); });
  }

  async #read(): Promise<void> {
    const { server, key } = this.#saved, client = this.#client();
    try {
      const [today, settings] = await Promise.all([client.today(), client.request<Settings>('GET', '/me/settings')]);
      const editors: Breakdown = await client.breakdown({ from: today.date, to: today.date }, 'editor');
      if (this.#saved.key !== key) return; // Déconnecté pendant la lecture.
      this.#save({ snapshot: { server, today, timezone: settings.timezone, here: editors.items.find((item) => item.label === this.#browser)?.human_seconds ?? 0, at: Date.now() } });
      this.#problem = null;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      this.#problem = { status: status === 401 || status === 403 ? 'auth' : status ? 'error' : 'offline', message: messageOf(error) };
    }
  }

  state(): State {
    const { server, key, site, sites, machine, paused, sent, snapshot, device } = this.#saved;
    const failed = this.#problem ?? (this.#sender.state === 'ok' ? null : { status: this.#sender.state, message: this.#sender.message });
    const status = device ? 'waiting' : !key ? 'none' : paused ? 'paused' : failed?.status ?? 'ok';
    return { status, message: failed?.message ?? '', server, site, code: device?.user_code ?? null, sites, blocked: this.#blocked, machine, browser: this.#browser, paused, pending: this.#queue.size, sent, snapshot };
  }

  #show(): void { void chrome.runtime.sendMessage({ state: this.state() }).catch(() => undefined); } // Aucune fenêtre ouverte : rien à prévenir.

  /** Un point orange quand le site affiché est mesuré : cela ne se fait jamais en cachette. */
  #badge(measured: boolean): void {
    const { status } = this.state();
    const [text, title] = status === 'paused' ? ['II', t('Tickwise est en pause')] : status === 'auth' ? ['!', t('Tickwise : reconnecte-toi')] : measured ? ['●', t('Tickwise mesure ce site')] : ['', 'Tickwise'];
    void chrome.action.setBadgeText({ text });
    void chrome.action.setBadgeBackgroundColor({ color: status === 'auth' ? '#c92a2a' : status === 'paused' ? '#62645a' : '#ff5a1f' });
    void chrome.action.setTitle({ title });
  }

  #client() { const { server, key } = this.#saved; return new TickwiseClient({ baseUrl: server, apiKey: () => key }); }
  #save(change: Partial<Saved>): void { Object.assign(this.#saved, change); void chrome.storage.local.set(change); }
}

const messageOf = (error: unknown) => error instanceof ApiError ? error.message
  : error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError') ? t('Le serveur est injoignable.')
  : error instanceof Error ? error.message : String(error);

function browserName(): string {
  const agent = navigator.userAgent;
  return /Firefox\//.test(agent) ? 'Firefox' : /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : 'Chrome';
}

const engine = chrome.storage.local.get().then(async (saved) => { const ready = new Engine({ ...EMPTY, ...saved } as Saved); await ready.start(); return ready; });
const wake = (action: (ready: Engine) => Promise<void>) => () => void engine.then(action).catch(console.error);

// Les écouteurs sont posés tout de suite, sinon le navigateur ne réveille pas le moteur.
chrome.alarms.onAlarm.addListener(wake((ready) => ready.tick()));
chrome.tabs.onActivated.addListener(wake((ready) => ready.touch()));
chrome.tabs.onUpdated.addListener((_id, change, tab) => { if (tab.active && (change.url || change.status === 'complete')) wake((ready) => ready.touch())(); });
chrome.windows.onFocusChanged.addListener(wake((ready) => ready.touch()));
chrome.idle.onStateChanged.addListener(wake((ready) => ready.touch()));
chrome.permissions.onAdded.addListener(wake((ready) => ready.settle()));
chrome.permissions.onRemoved.addListener(wake((ready) => ready.accessChanged()));
chrome.runtime.onStartup.addListener(wake((ready) => ready.tick()));
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'install') void chrome.runtime.openOptionsPage(); });
chrome.runtime.onMessage.addListener((message: Message, sender, reply: (answer: Answer) => void) => {
  if (sender.id !== chrome.runtime.id || !('type' in message)) return;
  engine.then((ready) => ready.answer(message)).then((state) => reply({ state }), (error: unknown) => reply({ error: messageOf(error) }));
  return true;
});
