# Functionality Checklist — Parity with `main`

## URLs (10 + 404)

- [ ] `/` — home
- [ ] `/about`
- [ ] `/projects`
- [ ] `/blog`
- [ ] `/blog/swift-android-workgroup` — July 11, 2025, 12 min
- [ ] `/blog/mv-mvvm-debate` — June 29, 2025, 7 min
- [ ] `/blog/apple-liquid-glass` — June 24, 2025, 6 min
- [ ] `/blog/argeotracking-analysis` — June 04, 2025, 8 min
- [ ] `/tranceguide` (noindex)
- [ ] `/tranceguide-privacy` (noindex)
- [ ] `404.html`

## Content

- [ ] 11 projects, 8 featured on home (NeuraPoster, k kiosk, Brezelkönig, avec 24/7, BLINQ, Location & Beacon SDK, News & Product Showcase, WorkPulse)
- [ ] Project links: App Store (NeuraPoster, k kiosk, Brezelkönig, avec 24/7), GitHub (WorkPulse, Cybergram)
- [ ] Nav: Home, Projects, Blog, About
- [ ] Social: mail a.maerki@gmx.ch, LinkedIn, GitHub, YouTube @theRumbleChannel
- [ ] About: experience, skills, hobbies, contact (ported from `About.tsx`)
- [ ] TranceGuide FAQ + privacy (converted from markdown)

## Functionality

- [ ] Project filtering: AND logic across all tech stacks (incl. otherTechStacks), clear filters, no-results message
- [ ] Dark mode: dark by default always, toggle persists via `localStorage.theme`, no flash on load
- [ ] Per-page SEO meta (title, description, canonical, OG/Twitter), Person JSON-LD on home
- [ ] Favicons, manifest, robots.txt, sitemap.xml, Google verification file

## Verification

- [ ] All 10 URLs return 200 via `python3 -m http.server`
- [ ] `git -C ../mark1 status --short` empty (old site untouched)
- [ ] No `package.json`, `node_modules`, or build step in this branch
