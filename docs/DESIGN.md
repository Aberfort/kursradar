# DESIGN.md — КурсРадар (Obsidian Grid / Swiss Terminal)

## 1. Color Tokens (CSS Variables via Tailwind `@theme`)

| Token | Value | Usage |
|---|---|---|
| `--color-kr-bg` | `#0D100F` | Page canvas background |
| `--color-kr-surface` | `#161B19` | Header bar, hero band surface, inputs, dropdowns, modals |
| `--color-kr-surface-hover` | `#1D2421` | Row hover, secondary button hover |
| `--color-kr-text` | `#F4F5F3` | Primary headings, branch names, exchange rates (17.49:1 on bg) |
| `--color-kr-muted` | `#9FA6A2` | Labels, addresses, timestamps, disclaimers (7.01:1 on surface) |
| `--color-kr-accent` | `#22C55E` | Best exchange rate, 2px left highlight on top row, crosshair target, active tab underline (8.39:1 on bg) |
| `--color-kr-accent-ink` | `#071A0E` | Text on `#22C55E` primary buttons (10.1:1) |
| `--color-kr-border` | `#2A322E` | 1px horizontal table dividers, hairline rules, input borders |
| `--color-kr-danger` | `#EF6C57` | Stale data (>24h), rate mismatch badge, validation errors (5.77:1 on surface) |

## 2. Typography

- **Sans (`--font-golos`):** `Golos Text` (`400, 500, 600, 700`)
  - Page H1: `28px–36px`, `font-bold`, `leading-tight`, `tracking-tight`
  - Section H2: `18px–20px`, `font-bold`, `leading-snug`
  - Body / Address: `14px`, `font-normal`, `leading-relaxed`
  - Table Header / Micro-label: `11px`, `font-mono`, `uppercase`, `tracking-wider`, `text-kr-muted`
- **Mono (`--font-jetbrains-mono`):** `JetBrains Mono` (`500, 600, 700`) with `tabular-nums`
  - Hero Best Rate: `36px–48px`, `font-bold`, `leading-none`
  - Table Rate Cell: `16px–18px`, `font-bold`, `leading-none`
  - Spread / Delta / Timestamp: `12px–13px`, `font-medium`

## 3. Grid, Spacing & Radii

- Container max-width: `1280px` (`max-w-7xl`), horizontal padding `16px` mobile / `24px` desktop.
- City page split: `62%` open tabular rate list / `38%` sticky vector map (stacks vertically on mobile; hero + rate list always above map on mobile).
- **Radii:**
  - Structural blocks & table rows: `0px` (hairline rules only)
  - Inputs, buttons, selects, inline badges: `6px` (`rounded-md`)
  - No `rounded-2xl` / `rounded-3xl` anywhere.
- **Shadows:** None (`shadow-none`). Depth is created strictly via `#0D100F` vs `#161B19` contrast and `1px solid #2A322E` rules.

## 4. States

- **Hover:** rows shift from transparent to `bg-kr-surface-hover`; links underline or brighten to `text-kr-text`.
- **Focus (Keyboard):** `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kr-accent`.
- **Disabled:** `opacity-45 cursor-not-allowed`.
- **Reduced motion:** all transitions/radar intro animations disabled under `@media (prefers-reduced-motion: reduce)`.

## 5. Rate Row Specification

Columns (desktop):
1. Network + District / Address + NBU registry check tag (`[Мережа • N точок]`)
2. Buy (`Купівля`, `JetBrains Mono tabular-nums`)
3. Sell (`Продаж`, `JetBrains Mono tabular-nums`, `text-kr-accent` when best)
4. Diff vs Best (`0.00 ₴` / `-0.15 ₴` or UAH delta on user amount)
5. Freshness (`14 хв тому`, `text-kr-danger` when `> 24 год`)
6. Action (`→` link to branch or expand addresses)

Best row receives `border-l-2 border-l-kr-accent bg-kr-surface/60`.

## 6. Forbidden Patterns

- No hardcoded hex colors in Tailwind utility classes (`bg-[#...]`).
- No `backdrop-blur`, glassmorphism, gradients, or neon glow.
- No pulsing `LIVE` dots (`animate-pulse`).
- No decorative Lucide icons next to every heading or pill capsules above headings.
- No profit guarantees or unverified booking promises.
