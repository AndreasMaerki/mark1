# Design Spec — Plain HTML Redesign

Source: `low-iron-light.png` (dark neon "CYBERPUNK CITY" inventory mockup), decisions confirmed 2026-12-28.

## Decisions

- Header: Home / Projects / Blog / About. Logo: `ANDREAS // MAERKI` (ice white). Theme toggle on the right. Desktop uses a three-column grid with centered navigation; mobile moves navigation to a second row.
- Hero: text left, profile photo as an identity disc right (bright ring inside a slowly turning broken ring). No search box.
- Project cards: no photos — accent glow + initials in the image area. Footer: tech stacks + GitHub/App Store/live links. No invented numeric stats.
- Theme: dark by default always (OS preference ignored); toggle switches to light. Light mode = same layout, inverted palette.
- Motion: slow Grid floor with one light cycle, one spaceship, pointer-reactive grid response, slowly turning disc ring, a circular theme-transition pulse, and animated filter reflow. No scroll animations. `prefers-reduced-motion` gets a still frame.
- Backdrop: glossy black Grid floor (Tron: Legacy look), one plain WebGL fragment shader in `assets/js/script.js`, no libraries. Distant skyline with one light beam right of centre, reflected in the floor; the light cycle (black silhouette, two glowing wheel rings) turns 90° along grid lines. The spaceship, an abstract version of Andreas' own design (long nose with canopy, broad tail, two side pods, two fins, glowing edges, short engine flames, no lettering), flies wide arcs behind the skyline, so the towers cover it as it passes (on page load it starts just left of the main tower): the nose follows the path and it banks into its turns. Small, slow, dimmed and very slightly blurred by the city's fog, low over the rooftops, it pulls a fading wall of light like the light cycle's, which tilts with the ship's banking. Faint reflection in the floor. Light mode shows the same scene in daylight, not inverted: bright horizon, blue-grey towers in mist, white glossy floor, cyan lines, dark bike. Static CSS grid without WebGL. Full strength on pages with project or blog cards. No light cycle or spaceship on text pages, where the Grid dims behind the text panel and returns to its right.

## Layout

- Max width 1440px, 48px side padding (24px on mobile), header 64px, thin 1px grid lines between header/hero/grid.
- Hero: 2-column grid `1.15fr / 0.85fr`, min-height 340px; stacks to 1 column <900px.
- Project grid: `repeat(4, 1fr)`, gap 16px; 3 columns <1100px, 2 <768px, 1 <480px.
- Blog grid: 2 columns, 1 <768px.
- 8px spacing scale (8, 16, 24, 32, 48, 64).

## Colours

Dark: background `#04070F`, card surface `#0A1220`, text `#F2FBFF`, secondary `#8A9BB0`, muted `#5A6B82`, accent ice blue `#8FE3FF`. Borders `rgba(148,197,255,0.12)`, hover `1px solid #8FE3FF`.

Orange `#FF7A1A` marks active filters only, in both themes. The spaceship takes its light colour from `--ship`: ice blue, pale gold in Fire Devil, bright cyan on a slate-blue hull in light mode, a little darker than the main tower. `--ship-clear` sets how much of it shows through the fog. No other accent colours: the app icons carry the colour.

Light: background `#F4F6FA`, surface `#FFFFFF`, text `#0B1220`, secondary `#475569`, muted `#64748B`, accent `#0090B3`.

## Typography

Space Grotesk (headings) + Inter (body), system fallback. All labels uppercase. Headline 56–64px (clamped), weight 700, line-height 1.05, letter-spacing -0.02em. Eyebrow/label 11–12px, weight 600, letter-spacing 0.18em. Nav 11–12px, weight 500, letter-spacing 0.12em. Card title 13px weight 700; stats 11px.

## Cards

Black glass: near-black panel, faint sheen at the top, sharp corners (`border-radius: 3px`), 20px padding. One continuous thin ice-blue edge (38% opacity) that turns near-white with a blue halo on hover or keyboard focus. No corner brackets, shine sweep or scanlines. Header (ice-blue dash + name + category), image area 212px with the app icon inside an identity disc: bright 176px ring plus a broken 198px outer ring that turns 40° on hover, thin divider above the tech stack. Light mode: same shape, white panel. Blog cards share this style (no disc; date, reading time and "Read post" in the footer).

## Hero copy

Eyebrow `PORTFOLIO // iOS DEVELOPMENT`, headline "10+ YEARS CRAFTING iOS APPLICATIONS" (from `Hero.tsx`).

## Text-heavy pages

Blog, about, TranceGuide, privacy: same header/footer, text on one glass panel like the cards (no hover effect), prose with ice-blue `h2`s and grid-line dividers. Blog posts have an "← All posts" link above and below the text.

## Open (defaults in use)

- Markdown: converted once with pandoc, committed as HTML.
- Deployment target: unconfirmed (Netlify vs Render) — cutover only.
