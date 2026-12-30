# DESIGN.md — КурсРадар (Modern Fintech Light + Dark)

## 1. Color Tokens (CSS Variables via Tailwind `@theme`)

Тема за замовчуванням — **світла** (`:root`), з перемикачем на **темну** (`html[data-theme="dark"]`).

| Token | Light (`:root`) | Dark (`[data-theme="dark"]`) | Usage |
|---|---|---|---|
| `--color-kr-bg` | `#F6F8F7` | `#0B0F0E` | Page canvas background |
| `--color-kr-surface` | `#FFFFFF` | `#131A17` | Cards, header bar, inputs, dropdowns, modals |
| `--color-kr-surface-muted` | `#EEF2F0` | `#1A231F` | Segmented controls, secondary chips, soft table headers |
| `--color-kr-surface-hover` | `#F1F5F3` | `#1E2824` | Row hover, secondary button hover |
| `--color-kr-text` | `#0F172A` | `#F4F6F5` | Primary headings, branch names, exchange rates |
| `--color-kr-muted` | `#52606D` | `#9BA8A2` | Labels, addresses, timestamps, disclaimers |
| `--color-kr-primary` | `#111827` | `#F4F6F5` | Primary CTA buttons (Wise-style high-contrast ink) |
| `--color-kr-primary-ink` | `#FFFFFF` | `#0B0F0E` | Text on `bg-kr-primary` buttons |
| `--color-kr-accent` | `#047857` | `#22C55E` | Best exchange rate, savings badges, active states, accents |
| `--color-kr-accent-soft` | `#ECFDF5` | `rgba(34, 197, 94, 0.12)` | Soft highlight for best rate row & savings pills |
| `--color-kr-accent-ink` | `#FFFFFF` | `#052E16` | Text on `bg-kr-accent` buttons/badges |
| `--color-kr-border` | `#E2E8F0` | `#26312C` | Card borders, subtle table dividers, input borders |
| `--color-kr-danger` | `#DC2626` | `#F87171` | Stale data (>24h), rate mismatch badge, validation errors |

## 2. Typography

- **Sans (`--font-golos`):** `Golos Text` (`400, 500, 600, 700`)
  - Page H1: `32px–44px`, `font-bold`, `leading-[1.12]`, `tracking-tight`
  - Section H2: `22px–26px`, `font-bold`, `leading-snug`, `tracking-tight`
  - Body / Address: `15px–16px` (`text-sm` / `text-base`), `leading-relaxed`
  - Labels / Meta: `12px–13px` (`text-xs`), avoid unreadable `10px–11px` micro-text
- **Mono (`--font-jetbrains-mono`):** `JetBrains Mono` (`500, 600, 700`) with `tabular-nums`
  - Hero / Converter Rate: `32px–44px`, `font-bold`, `leading-none`
  - Table / Card Rate Cell: `20px–24px`, `font-bold`, `leading-none`
  - Spread / Delta / Timestamp: `13px–14px`, `font-medium`

## 3. Grid, Spacing, Radii & Elevation

- Container max-width: `1280px` (`max-w-7xl`), horizontal padding `16px` mobile / `24px` desktop.
- Generous section rhythm: `space-y-14` / `lg:space-y-16`.
- City page split: spacious card/row rate list (`60%`) + sticky vector map (`40%`) on desktop; clean **«Список / Карта»** toggle on mobile.
- **Radii:**
  - Cards & major containers: `rounded-2xl` (`16px`)
  - Inner panels, inputs, buttons: `rounded-xl` (`12px`)
  - Pills, tags, segmented controls: `rounded-full` or `rounded-lg`
- **Elevation:**
  - Subtle hairline borders (`border-kr-border`) + soft tactile card shadows (`shadow-sm` / `shadow-kr-card`) in light mode, restrained surface contrast in dark mode.

## 4. States

- **Hover:** smooth elevation or `bg-kr-surface-hover`; interactive links brighten to `text-kr-accent`.
- **Focus (Keyboard):** `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kr-accent`.
- **Disabled:** `opacity-45 cursor-not-allowed`.
- **Reduced motion:** all transitions disabled under `@media (prefers-reduced-motion: reduce)`.

## 5. Forbidden Patterns

- No hardcoded hex colors in Tailwind utility classes (`bg-[#...]`, `text-[#...]`) — always use `kr-*` tokens so light and dark themes stay consistent.
- No theme-breaking raw classes (`bg-white`, `text-slate-900`, `bg-slate-50`) instead of `bg-kr-surface`, `text-kr-text`, `bg-kr-bg`.
- No pulsing `LIVE` dots (`animate-pulse`), neon glow, or heavy visual clutter.
- No profit guarantees or unverified booking promises.
