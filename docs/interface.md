# Interface direction

English | [Français](interface.fr.md)

What the owner asked for: a real dashboard, and a very professional home page with light 3D, animations and images. Light, original, never copied. The full rules are in the `design` skill.

## The dashboard

- **Frame**: beige sidebar with icons and names, fixed top bar, light rounded sheet, white cards.
- **Mobile**: the top bar and the title form a flat rounded beige area. The first figure is shown very large, the others as spaced lines. The dashboard opens on the 3D crown of your real day, which turns under your finger. Floating bar at the bottom: four screens and the menu.
- **The graduated ruler** stays the signature: axis of the activity chart, 24-hour dial, gauges, current page in the menu.
- **Orange = you, blue = agents**, everywhere. Languages have their own palette.
- **Charts**: hover, keyboard arrows, legend, and values you can read without hovering.
- **Avoid**: purple gradients, frosted glass, neon, cards with a coloured border, emoji, slogans.

Components: `PageHeader`, `Panel`, `Stat`, `Loaded` in `components/ui.tsx`, and `components/charts.tsx`. Colours in `app/globals.css`. Fonts: Schibsted Grotesk, and Commit Mono for paths and branches.

## The home page

- **The crown**: the sample day becomes a circular ruler in 3D. One turn is 24 hours, each peg is a quarter of an hour. A still image replaces it while loading, without WebGL or with reduced motion.
- **Animations** on scroll with gsap. Everything stays visible without them.
- **Images**: 3D renders of the brand and real screenshots of the product, in `public/images`.

## Screens

| Route | Content |
| --- | --- |
| `/` | Presentation of the product |
| `/sign-in` | Email and password, or GitHub when the server offers it; direct entry in demo mode |
| `/docs`, `/docs/[page]` | Documentation: guides, API routes, progress, what's new |
| `/device` | Approve the code shown by VS Code |
| `/authorize` | What an app may see and change, and where the person goes next, before accepting or refusing |
| `/sign-up`, `/password`, `/verify-email`, `/unsubscribe` | Account: creation, forgotten password, links received by email |
| `/u/[username]` | Public profile, only if the person turned it on |
| `/app` | Home: key figures, activity, dial or calendar, projects, languages, goals, agents |
| `/app/journal` | One day: timeline, work blocks, meetings, summary to review |
| `/app/analysis` | Any period, by project, branch, file, language, category or machine |
| `/app/projects` and `/app/projects/[id]` | Search, sort, details, branches, files, editing, linked repository, archiving, merging |
| `/app/agents` | Costs by model, project or tool; attribution; the day's sessions on a timeline |
| `/app/goals` | Progress, creation, deletion |
| `/app/assistant` | Questions, streamed answer, figures used shown |
| `/app/leaderboards` | Public leaderboard and private leaderboards, only for those who join |
| `/app/team` | Team time, AI budget, what I share, members and roles, dashboards |
| `/app/invoices` and `/app/invoices/[id]` | Draft from the measured time, editable lines, issuing, PDF |
| `/app/settings/[section]` | Account, keys and machines, import and export, corrections, reports, profile and badges, integrations, assistant and MCP, developers |
| `/app/settings` | Masking with a real preview of what leaves; idle delay with a recalculated example |

A `Ctrl+K` / `Cmd+K` palette leads to every screen and project. Empty states give the next step. Sample data is labelled as such.

## Browser extension

- 360 px popup: today's time, the day on a ruler, then a switch for the site being shown.
- Settings: server, measured sites, what leaves, recent uploads word for word.
- Same colours as the site, HeroUI v3 components. An orange dot on the icon when the site is measured.

## Installable app

- The site installs on phones and computers. Shortcuts: Journal, AI agents, Goals.
- Settings, Apps: the steps depend on the device. No window opens by itself.
- Without the server, a clear page says so and reloads as soon as the network is back.

## Languages

- English and French. English is written in the code, French in `french.ts`. The addresses of the site are in English only.
- The language is changed on the public home page, the sign-in page, the account menu and the Account page. Its name is always written in its own language.
- The home page's screenshots exist in both languages: `overview*` and `vscode*-en` in English, `apercu*` and `vscode*` in French.
- Formats: `4h 32m`, `16:31`, `45%` in English; `4 h 32`, `16 h 31`, `45 %` in French. Always through the functions of `packages/core/src/format.ts`.

## HeroUI v3 (3.2.9)

- No native component: buttons, fields, dates, lists, tables and forms come from HeroUI. `apps/web/test/heroui.test.ts` checks it. Only choosing a file goes through React Aria, the base of HeroUI, which has no such component.
- No global provider. Components are composed: `Tabs.List`, `Meter.Track`, `Modal.Backdrop`, `Select.Popover`.
- `Button` variants: `primary`, `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`.
- For a link shaped like a button: `buttonVariants()` on `next/link`.
- When in doubt, read the types in `apps/web/node_modules/@heroui/react/dist/components/<name>/`.

## VS Code extension

- **Collection**: a heartbeat when the file changes, when it is saved, or every 2 minutes of activity in the same file.
- **Offline**: durable queue on disk, uploads in batches of 100, growing delay, UUIDs against duplicates.
- **Attribution**: several lines inserted at once are "unknown".
- **Sign-in**: a code to approve on the website, or a pasted key. The key goes in `SecretStorage`.
- **Status bar**: today's time, details on hover, up to date, offline or error state.
- **The crown**: the "Today" widget draws the day in relief, in SVG and in the theme's colours. No 3D library in the extension.
- **Space**: in the panel, widgets are separated by a line, with no box. Their controls appear on hover or with the keyboard. In the full tab, they are cards.
- **Six widgets** to reorder (mouse and keyboard) and hide: today, current project with its branches of the day, AI agents, goals, rhythm, languages and files.
- **Commands**: sign in, pause, open the full tab, goal, diagnostics, show recent uploads, link an agent (Claude Code or Codex) or start Copilot CLI.
- Colours of the active VS Code theme, webview with a strict CSP and a nonce, no notification by default, activation under 100 ms.
- Claude Code exports its sessions, tokens and costs through OpenTelemetry. Check the variables in its documentation before writing them.
