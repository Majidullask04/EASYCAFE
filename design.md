# EasyCafe — Design Constitution

Locked direction for every surface in this repository. If a change breaks a rule
here, the change is wrong — including changes made by an agent.

## Direction

**Warm Espresso & Precision Brass.** Hospitality operations software that stays
legible under lunch-rush pressure and feels appetising on a guest's phone. Tactile
warm paper, a deep espresso rail, one disciplined amber accent. Nothing decorative
that does not carry information.

Two rooms, one system:

- **Merchant console** — warm alabaster canvas, white cards, espresso sidebar.
  Built for a cashier at 1 pm with a queue and a chef reading a ticket at 1.5 m.
- **Guest QR app** — warm paper, larger touch targets, appetising dish rows, a
  sticky cart bar, no restaurant jargon.

## Anti-patterns (hard bans)

- No emoji in UI chrome, navigation, buttons, status pills or empty states.
- No gradients, glows, glassmorphism, neon, purple/violet, "AI slop" hero blobs.
- No fake metrics, invented testimonials, lorem ipsum, or "0.00%" placeholders
  dressed as data.
- No uppercase tracked labels longer than four words.
- No italic display headings.
- No motion on more than opacity/transform; nothing above 180 ms.
- No second accent colour. Status colours are functional, never decorative.

## Colour tokens (`src/styles/tokens.css`)

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#FAF9F6` | App background |
| `surface` | `#FFFFFF` | Cards, sheets, tables |
| `surface-sunk` | `#F4F1EC` | Wells, table headers, progress tracks |
| `ink` | `#14120F` | Primary text, prices |
| `ink-soft` | `#453D36` | Secondary text |
| `muted` | `#6B635B` | Labels, metadata (AA on canvas) |
| `faint` | `#7A7168` | Least important metadata only |
| `line` / `line-strong` | `#E7E2DA` / `#D5CEC3` | 1 px borders |
| `espresso` / `well` / `line` | `#141210` / `#231F1C` / `#2E2925` | Sidebar rail |
| `amber` | `#D97706` | Accent marks, active dots, decorative icons |
| `amber-hover` | `#B45309` | Primary button fill and text links (white text passes AA) |
| `amber-tint` / `edge` | `#FEF3C7` / `#F6D99B` | Selected rows, brand badges |
| `cobalt` | `#2563EB` | KDS **Preparing** |
| `emerald` | `#059669` | KDS **Ready**, stock healthy |
| `crimson` | `#DC2626` | KDS **Delayed >12 m**, errors, wastage |
| veg / non-veg / egg | `#0F7A3D` / `#B3261E` / `#B7791F` | Diet marks |

Contrast floor: **4.5:1** for body text, **3:1** for ≥18.67 px or bold ≥14 px.
Amber `#D97706` on white is 3.19:1 — therefore it is *never* used for text or for
white-on-amber button fills. Use `amber-hover` for both.

## Typography

- Display/UI: **Manrope** (700/800 for headings, 600 for labels, 400–500 body).
- Figures: **JetBrains Mono** with `font-variant-numeric: tabular-nums` on every
  price, GST line, order code, timer, stock quantity and phone number. Utility
  class: `.num`.
- Headings: tracking `-0.025em`, never italic.
- Body sizes: 13 px base in the console, 13.5 px in the guest app; meta 11–12 px;
  never below 11 px for readable copy.
- Sidebar group labels: 11 px, `0.14em` tracking, 600+, muted warm grey.

## Space & shape

- 4 px base scale; card padding 16–20 px; grid gaps 12/16 px.
- Radii: 6 (controls), 10 (inputs), 14 (cards), 20 (sheets/mobile).
- Borders are 1 px `line`; elevation is used only for overlays (`shadow-lift`).
- Console content max width 1440 px; guest column max width 512 px.

## Components

- **Buttons** — 40 px (md) / 44 px (lg, guest app). Primary is `amber-hover` with
  white text. Secondary is surface + `line-strong`. Destructive is crimson tint.
- **Status pill** — dot + uppercase 11 px label; colour is functional only.
- **Diet mark** — the Indian square-with-dot indicator, 10–14 px, never emoji.
- **KDS ticket** — code + status on row one, table/channel/time on row two, mono
  SLA clock that turns amber at 6 min and crimson at 12 min, dish lines with qty
  chips and modifier/note text, then one primary action.
- **Tables** — header row 10.5 px uppercase muted; rows separated by `line`;
  numeric columns right aligned with `.num`.
- **Sheets/Drawers** — right slide-over on console, bottom sheet on mobile;
  close button top-right, ESC closes, body scroll locked.
- **Empty states** — plain sentence + optional Hairline figure on the exact parent
  surface (`--hairline-stroke` set to the line colour, no plate seam).

## Motion

- 150–180 ms, `cubic-bezier(0.22, 1, 0.36, 1)`; transform/opacity only.
- `prefers-reduced-motion: reduce` collapses everything to 0.01 ms.
- No looping animation in the console except a 1 s SLA clock tick.

## Accessibility floor

- Visible `:focus-visible` ring: 2 px amber, 2 px offset, on every control.
- Tap targets ≥ 40 px in the console and ≥ 44 px in the guest app.
- Every icon-only button carries `aria-label`; toggles are `role="switch"`.
- Live regions announce order toasts; forms are `<label>`-bound.
- No horizontal overflow between 375 px and 1440 px.

## Print

- KOT/bill: `.receipt` = 80 mm, 3 mm side padding, dashed tear rules, mono figures,
  `@page { size: 80mm auto }`. Table tent: A6 in a clean pop-up print window.
