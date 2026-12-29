/** Images à intégrer, rapport par email et résumé du jour. */
import { locale, t, words } from './locale.ts';
import { formatDay, formatDuration, formatPercent, formatUsd } from './format.ts';
import type { BreakdownItem, Commit, DailySummary, EmbedKind, ReportFrequency, ReportPreview, Summary, TimelinePoint } from './types.ts';

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const THEMES = { light: { page: '#ffffff', ink: '#14150f', soft: '#62645a', line: '#e6e3d9' }, dark: { page: '#1b1c18', ink: '#f5f3ec', soft: '#b3b5aa', line: '#3a3c34' } };
const SCALE = ['#ff5a1f', '#e08e0b', '#2f9e5b', '#8b5fbf', '#0f8ac4', '#8b8d83'];
export type EmbedTheme = keyof typeof THEMES;
export interface EmbedData { total: number; range: string; items: Pick<BreakdownItem, 'label' | 'human_seconds'>[]; points: Pick<TimelinePoint, 'human_seconds'>[] }

/** Dessine un badge ou un graphique. Aucune police ni image distante : il s'affiche partout, même dans un README. */
export function embedSvg(kind: EmbedKind, data: EmbedData, theme: EmbedTheme = 'light'): string {
  const { page, ink, soft, line } = THEMES[theme];
  const font = 'font-family="ui-sans-serif,system-ui,Segoe UI,Helvetica,Arial,sans-serif"';
  const total = formatDuration(data.total);
  const wrap = (width: number, height: number, label: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}" ${font}><title>${escapeHtml(label)}</title>${body}</svg>`;
  if (kind === 'badge') {
    const width = 92 + total.length * 8;
    const ticks = Array.from({ length: 5 }, (_, index) => `<rect x="${10 + index * 4}" y="${index === 2 ? 6 : 10}" width="1.6" height="${index === 2 ? 12 : 8}" fill="#14150f"/>`).join('');
    return wrap(width, 24, t('Temps de code : {0}, {1}', total, data.range), `<rect width="${width}" height="24" rx="6" fill="${page}" stroke="${line}"/><path d="M0 6a6 6 0 0 1 6-6h30v24H6a6 6 0 0 1-6-6z" fill="#ff5a1f"/>${ticks}<text x="46" y="16" font-size="12" fill="${soft}">code</text><text x="${width - 10}" y="16" font-size="12" font-weight="700" text-anchor="end" fill="${ink}">${total}</text>`);
  }
  const frame = (title: string, height: number, body: string) => wrap(420, height, `${title}, ${data.range}`, `<rect x=".5" y=".5" width="419" height="${height - 1}" rx="14" fill="${page}" stroke="${line}"/><text x="24" y="36" font-size="15" font-weight="700" fill="${ink}">${title}</text><text x="396" y="36" font-size="12" text-anchor="end" fill="${soft}">${escapeHtml(data.range)}</text>${body}`);
  if (kind === 'activity') {
    const top = Math.max(1, ...data.points.map((point) => point.human_seconds)), step = 372 / Math.max(1, data.points.length);
    const bars = data.points.map((point, index) => { const height = (point.human_seconds / top) * 84; return height ? `<rect x="${(24 + index * step + step * 0.15).toFixed(1)}" y="${(144 - height).toFixed(1)}" width="${(step * 0.7).toFixed(1)}" height="${height.toFixed(1)}" rx="2" fill="#ff5a1f"/>` : ''; }).join('');
    return frame(t('{0} de code', total), 168, `${bars}<rect x="24" y="144" width="372" height="4" rx="2" fill="${ink}"/>`);
  }
  const sum = data.items.reduce((all, item) => all + item.human_seconds, 0) || 1;
  const rows = data.items.slice(0, 5);
  const body = rows.map((item, index) => {
    const y = 66 + index * 28, name = item.label.length > 22 ? `${item.label.slice(0, 21)}…` : item.label;
    return `<text x="24" y="${y}" font-size="13" fill="${ink}">${escapeHtml(name)}</text><rect x="190" y="${y - 10}" width="150" height="10" rx="5" fill="${line}"/><rect x="190" y="${y - 10}" width="${Math.max(4, (item.human_seconds / sum) * 150).toFixed(1)}" height="10" rx="5" fill="${kind === 'projects' ? SCALE[0] : SCALE[index]}"/><text x="396" y="${y}" font-size="13" font-weight="700" text-anchor="end" fill="${ink}">${formatPercent(item.human_seconds / sum)}</text>`;
  }).join('');
  return frame(kind === 'projects' ? t('Projets') : t('Langages'), 62 + Math.max(1, rows.length) * 28, body || `<text x="24" y="66" font-size="13" fill="${soft}">${t('Rien à montrer pour l’instant.')}</text>`);
}

const FREQUENCIES: Record<ReportFrequency, string> = words({ daily: 'Ta journée', weekly: 'Ta semaine', monthly: 'Ton mois' });
export function buildReport(frequency: ReportFrequency, summary: Summary, projects: readonly BreakdownItem[], unsubscribeUrl: string): ReportPreview {
  const { totals, from, to } = summary;
  const long = { day: 'numeric', month: 'long' } as const;
  const dates = from === to ? formatDay(to) : t('du {0} au {1}', formatDay(from, long), formatDay(to, long));
  const subject = t('{0} : {1} de code', FREQUENCIES[frequency], formatDuration(totals.human_seconds));
  const rows = projects.filter((item) => item.human_seconds > 0).slice(0, 5);
  const text = [`${subject}, ${dates}.`, ...rows.map((item) => t('- {0} : {1}', item.label, formatDuration(item.human_seconds))), t('Tes agents : {0}, coût estimé {1}. Ce n’est pas une facture.', formatDuration(totals.agent_seconds), formatUsd(totals.ai_cost_usd)), t('Ne plus recevoir ces emails : {0}', unsubscribeUrl)].join('\n');
  const cell = 'padding:10px 0;border-top:1px solid #e6e3d9';
  const html = `<!doctype html><html lang="${locale()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title><body style="margin:0;background:#f0ede4;font:16px/1.5 system-ui,Segoe UI,Helvetica,Arial,sans-serif;color:#14150f"><div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#ff5a1f;border-radius:20px;padding:28px"><p style="margin:0;font-weight:600">${FREQUENCIES[frequency]}, ${escapeHtml(dates)}</p><p style="margin:8px 0 0;font-size:44px;line-height:1;font-weight:800;letter-spacing:-.04em">${formatDuration(totals.human_seconds)}</p></div><div style="background:#fff;border-radius:20px;padding:20px 28px;margin-top:12px"><table style="width:100%;border-collapse:collapse">${rows.map((item, index) => `<tr><td style="${index ? cell : 'padding:10px 0'}">${escapeHtml(item.label)}</td><td style="${index ? cell : 'padding:10px 0'};text-align:right;font-weight:700">${formatDuration(item.human_seconds)}</td></tr>`).join('') || `<tr><td>${t('Aucun projet sur cette période.')}</td></tr>`}</table></div><div style="background:#dcf3fd;border-radius:20px;padding:20px 28px;margin-top:12px"><strong>${t('Tes agents : {0}', formatDuration(totals.agent_seconds))}</strong><br>${t('Coût estimé {0}. Ce n’est pas une facture.', formatUsd(totals.ai_cost_usd))}</div><p style="text-align:center;font-size:14px"><a style="color:#62645a" href="${escapeHtml(unsubscribeUrl)}">${t('Ne plus recevoir ces emails')}</a></p></div></body></html>`;
  return { subject, html, text };
}

/** Brouillon de standup. Chaque chiffre vient des mesures, sans modèle d'IA. */
export function buildDailySummary(date: string, summary: Summary, projects: readonly BreakdownItem[], branches: readonly BreakdownItem[], commits: readonly Commit[], meetings: readonly { title: string | null; seconds: number }[]): DailySummary {
  const worked = projects.filter((item) => item.human_seconds > 0);
  const lines = [`**${formatDay(date).replace(/^./, (letter) => letter.toUpperCase())}**`, ''];
  if (!worked.length && !meetings.length) lines.push(t('Aucune activité mesurée ce jour-là.'));
  else lines.push(t('{0} de code sur {1} projet{2}.', formatDuration(summary.totals.human_seconds), worked.length, worked.length > 1 ? 's' : ''), '', ...worked.slice(0, 4).map((item) => t('- {0} : {1}', item.label, formatDuration(item.human_seconds))));
  const active = branches.filter((item) => item.human_seconds > 0).slice(0, 3);
  if (active.length) lines.push('', t('Branches : {0}.', active.map((item) => `\`${item.label}\``).join(', ')));
  if (commits.length) lines.push('', t('Commits :'), ...commits.slice(0, 6).map((commit) => `- ${commit.message}`));
  if (meetings.length) lines.push('', t('Réunions : {0}, comptées à part.', formatDuration(meetings.reduce((sum, item) => sum + item.seconds, 0))));
  if (summary.totals.agent_seconds) lines.push('', t('Agents : {0}, coût estimé {1}.', formatDuration(summary.totals.agent_seconds), formatUsd(summary.totals.ai_cost_usd)));
  return { date, markdown: lines.join('\n'), evidence: [{ tool: 'get_summary', from: date, to: date, filters: { by: 'project' }, result: Object.fromEntries(worked.map((item) => [item.label, formatDuration(item.human_seconds)])) }] };
}
