---
name: design
description: Visual and UX direction for the Tickwise dashboard, landing page and VS Code widgets. Use before creating or changing any screen, component, chart, image or animation.
---

# Design

The owner wants a real product dashboard and a truly professional landing page. Original work only: study references for quality and rhythm, never copy a layout, text, image or logo.

## Always

- The site is light. No dark mode. The VS Code extension follows the active editor theme.
- Orange is human work. Blue is agent work. Never swap them, never use them for anything else in a chart.
- The signature is a ruler: ticks, a graduated band, a 24-hour dial. Use it where it measures something, not as wallpaper.
- The interface is in French, informal (`tu`), short sentences, no slogans.
- Numbers must be true. Landing and demo figures come from `packages/core/src/demo.ts` and the page says they are an example. AI cost is always labelled as an estimate.
- Avoid: purple gradients, glass effects, neon, emoji, cards with a coloured side border.

## Dashboard (`/app`)

- Frame: beige sidebar with labelled icons, sticky top bar, rounded light sheet, white rounded cards.
- Build with `PageHeader`, `Panel`, `Stat` and `Loaded` from `components/ui.tsx`, and with `components/charts.tsx`. Controls are HeroUI v3 components.
- Every chart has one axis, a legend for two or more series, a hover layer, keyboard access and text values that stay readable without hovering.
- Every screen has loading, empty and error states. An empty state gives the next step.
- Phone layout: drawer menu, five-icon bottom bar, no horizontal scroll at 360 px.

## Landing page (`/`)

- The hero shows the example day as a 3D graduated crown (`components/crown-scene.ts`), drawn from real demo data. three.js is loaded after the page, pauses off screen, and a still image covers loading, missing WebGL and reduced motion.
- Scroll animation uses gsap in `useMotion`. Content is visible without JavaScript and with `prefers-reduced-motion`.
- Product pictures are real captures. Refresh `public/images/apercu*.webp` and `vscode*.webp` when those screens change.
- Never promise a feature that does not exist yet. Say what is under construction.

## VS Code widgets

- Colours come only from `--vscode-*` variables. Check a light, a dark and a high contrast theme.
- Strict CSP, a nonce, no inline style or script, no remote resource. Build nodes with `h()`, never `innerHTML`.
- No notification unless the user started the action.

## Before showing the result

Build, run, capture at 1440 px and 390 px, look at the captures, and fix what is not beautiful. Check overflow at 360 px and the browser console.
