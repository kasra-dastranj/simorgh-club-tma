# DESIGN.md — Alborz Alpine Logbook (دفترچه صعود و ارتفاع‌سنج البرز)

## Visual World
Inspired by alpine topographic survey sheets, high-altitude rescue shelters, and expedition altimeters. Calm dark basalt stone surfaces let elevation data, summit milestones, and primary actions stand out without neon glare or decorative glass.

## Color System (Semantic Tokens)
- `--bg-ground`: `#0c0e11` (Volcanic Basalt — page background, plain without decorative grids)
- `--bg-surface`: `#14181e` (Refuge Stone — primary panels and rows)
- `--bg-elevated`: `#1b212a` (Altimeter Inset — segmented controls, inputs, metric strips)
- `--border-subtle`: `#242c37` (Hairline structural separator — elevation declared once via border)
- `--border-strong`: `#333e4d` (Interactive hover/active border)
- `--ink-primary`: `#f3f1eb` (Warm Alpine Snow — ≥14:1 contrast)
- `--ink-secondary`: `#a3aeb9` (Granite Mist — ≥6.5:1 WCAG AA contrast)
- `--ink-muted`: `#7c8896` (Slate Dust — ≥4.6:1 contrast for metadata)
- `--accent-primary`: `#e85d2a` (Alpine Rescue Terracotta — primary CTAs, active selection, live progress)
- `--accent-primary-hover`: `#f16f3f`
- `--semantic-verified`: `#2ea87c` (Pine Ridge — verified ascents, valid insurance, completed peaks)
- `--semantic-simorgh`: `#d9a441` (Simorgh Ochre Gold — reserved strictly for 31-peak Simorgh milestones & #1 rank)
- `--semantic-winter`: `#5c9ce6` (Glacier Steel — winter climbs, elevation profile curves)
- `--semantic-danger`: `#e04f5f` (Avalanche Crimson — expired insurance, reject/cancel actions)

## Typography & Hierarchy
- Single font family: `Vazirmatn` (Persian-first sans), fixed rem scale (`11px`, `12px`, `13px`, `14px`, `16px`, `20px`, `24px`).
- All elevations, XP values, distances, rankings, and counts use `font-variant-numeric: tabular-nums`.
- Zero emojis standing in for UI icons: uniform 1.75px stroke `lucide-react` icons + bespoke `<SimorghCrest />` geometric vector mark.

## Signature Move
Topographic elevation scale & contour telemetry: precision altitude tick lines and topographic grids appear **strictly** on genuine geographic/measurement instruments (Iran Peaks Map & GPX Elevation Profile), paired with an editorial topographic Summit Certificate PNG export.

## Interaction & Craft Floor
- Single-layer elevation (1px border on cards; soft offset shadow only on floating dialogs).
- Zero nested cards; flat editorial list rhythm separated by hairlines.
- Skeleton loading state matching the dashboard geometry.
- Minimum 44px touch targets for primary controls, visible `#e85d2a` keyboard focus rings, 150–200ms state transitions.
