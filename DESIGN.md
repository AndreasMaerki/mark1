# Design Spec — Plain HTML Redesign

Source: `low-iron-light.png` (dark neon "CYBERPUNK CITY" inventory mockup), decisions confirmed 2026-12-28.

## Decisions

- Header: Home / Projects / Blog / About. Logo: `ANDREAS // MAERKI` (yellow). Theme toggle on the right.
- Hero: text left, profile photo in a neon frame right. No search box.
- Project cards: no photos — accent glow + initials in the image area. Footer: tech stacks + GitHub/App Store/live links. No invented numeric stats.
- Theme: dark by default always (OS preference ignored); toggle switches to light. Light mode = same layout, inverted palette.
- Motion: slow Grid floor with one light cycle, plus hover glow. No scroll animations. `prefers-reduced-motion` gets a still frame.
- Backdrop: glossy black Grid floor (Tron: Legacy look), one plain WebGL fragment shader in `assets/js/script.js`, no libraries. Distant skyline with one light beam right of centre, reflected in the floor; the light cycle turns 90° along grid lines. Dark mode only; static CSS grid without WebGL. Full strength on pages with project cards, 40% and no light cycle on text pages.

## Layout

- Max width 1440px, 48px side padding (24px on mobile), header 64px, thin 1px grid lines between header/hero/grid.
- Hero: 2-column grid `1.15fr / 0.85fr`, min-height 340px; stacks to 1 column <900px.
- Project grid: `repeat(4, 1fr)`, gap 16px; 3 columns <1100px, 2 <768px, 1 <480px.
- Blog grid: 2 columns, 1 <768px.
- 8px spacing scale (8, 16, 24, 32, 48, 64).

## Colours

Dark: background `#04070F`, card surface `#0A1220`, text `#FFFFFF`, secondary `#8A9BB0`, muted `#5A6B82`, accent cyan `#00E5FF`, magenta `#FF2E88`, purple `#8B5CF6`, orange `#FF7A1A`, blue `#3B82F6`, logo yellow `#EAC832`. Borders `rgba(148,197,255,0.12)`, hover `1px solid #00E5FF`.

Light: background `#F4F6FA`, surface `#FFFFFF`, text `#0B1220`, secondary `#475569`, muted `#64748B`, accent `#0090B3`, logo `#9A7B00`.

## Typography

Space Grotesk (headings) + Inter (body), system fallback. All labels uppercase. Headline 56–64px (clamped), weight 700, line-height 1.05, letter-spacing -0.02em. Eyebrow/label 11–12px, weight 600, letter-spacing 0.18em. Nav 11–12px, weight 500, letter-spacing 0.12em. Card title 13px weight 700; stats 11px.

## Cards

Sharp corners (`border-radius: 3px`), 20px padding, header (cyan dash + name + category), image area ~190px with radial accent glow at 18% opacity, stats divider `border-top: 1px solid rgba(255,255,255,0.08)`, hover: cyan border + `box-shadow: 0 0 24px rgba(0,229,255,0.25)`.

## Hero copy

Eyebrow `PORTFOLIO // iOS DEVELOPMENT`, headline "10+ YEARS CRAFTING iOS APPLICATIONS" (from `Hero.tsx`).

## Text-heavy pages

Blog, about, TranceGuide, privacy: same header/footer, prose with cyan `h2`s and grid-line dividers.

## Open (defaults in use)

- Markdown: converted once with pandoc, committed as HTML.
- Deployment target: unconfirmed (Netlify vs Render) — cutover only.
