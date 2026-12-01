---
name: apple-hig
description:  Apple Solid-Surface Design Contract (Matte Porcelain & Carbon architecture with concentric radii, diffused ambient shadows, and zero glassmorphism, adapted for high-density enterprise audit workflows). Mandatory for all frontend UI work across apps/web.
---

# MEINTX Apple HIG / Solid-Surface Design Contract

Every UI surface, overlay, control, and feature page in `apps/web` MUST adhere to this permanent design contract. Always load `.agents/skills/apple-design/SKILL.md` alongside this skill for motion, gesture, and spring physics guidance.

## 1. Core Aesthetic Architecture (90 / 8 / 2 Restraint)
- **90% Quiet Solid Canvas**: Crisp Matte Porcelain (`#F2F4F8`) in Daylight; Crisp Matte Obsidian (`#0D1017`) in Carbon.
- **8% Opaque Elevated Surfaces**: Solid white (`#FFFFFF`) or matte slate (`#161B26` / `#1B2130`) cards, rails, popovers, and sheets separated by tonal elevation, crisp `1px` hairline borders, and multi-layered diffused ambient shadows.
- **2% Semantic Accent**: System Blue (`#007AFF` Daylight / `#0A84FF` Carbon) for active pill selections and primary actions; semantic green/amber/red strictly reserved for verified, caution/hold, and exception states.

## 2. Non-Negotiable Geometric & Surface Rules

### A. Zero Glassmorphism & Zero `backdrop-filter` Blur
- **Never use `backdrop-filter: blur(...)` or semi-transparent `rgba(...)` backgrounds** on cards, navigation rails, popovers, HUD docks, or modals. Every UI surface must be 100% opaque (`1.0` alpha) so dense financial tables, KRA receipts, and OCR documents never bleed through.
- **Modal Scrims**: Modal backdrops may use a subtle solid-tint dim (`rgba(15, 23, 42, 0.28)` in Daylight / `rgba(0, 0, 0, 0.52)` in Carbon) with `backdrop-filter: none` so the underlying workspace stays crisp and unblurred.

### B. Opaque Surface Elevation Ladder
Separate hierarchy through crisp solid tonal steps + subtle `1px` hairline borders (`--border-hairline`) + multi-layered soft diffused ambient shadows (`--shadow-card`, `--shadow-popover`, `--shadow-modal`):
- **Daylight (Matte Porcelain)**:
  - Canvas `#F2F4F8` → Inset Well `#F6F8FB` → Rail / Card / Popover / Modal `#FFFFFF`
  - Hairline `#E5E9F0`, Strong Border `#D5DCE6`, Accent `#007AFF` (hover `#0066D6`, soft tint `#EAF3FF`)
- **Carbon (Matte Obsidian)**:
  - Canvas `#0D1017` → Inset Well `#11151E` → Rail `#131722` → Card `#161B26` → Modal `#181E2B` → Popover `#1B2130`
  - Hairline `#242B3B`, Strong Border `#313A4F`, Accent `#0A84FF` (hover `#409CFF`, soft tint `#152540`)

### C. Concentric Radius Formula
Nested rounded surfaces MUST maintain optical concentricity:
$$R_{\text{inner}} = R_{\text{outer}} - \text{padding}$$

Use the canonical radius tokens from `apps/web/styles/meintx-glass-tokens.css`:
- `--radius-shell: 24px` — modal sheets and outer workspace containers
- `--radius-card: 20px` — bento tiles and primary elevated cards
- `--radius-popover: 20px` — floating opaque popovers and context menus (`padding: 8px`)
- `--radius-inner: 14px` — inset wells, nested form groups, and modal body wells (`24px - 10px`)
- `--radius-control: 10px` — compact inputs and secondary controls inside dense workbenches
- `--radius-pill: 9999px` — active menu items (`PillMenuItem`), segmented pills, switches, badges, and primary buttons

### D. Operational Density Split (`1440x900`)
- **Generous Breathing Room on Chrome**: Navigation rails, KPI bento tiles (`StatBentoTile`), popovers (`SurfacePopover`), and modal sheets (`SurfaceModal`) use airy padding (`16px–24px`) and calm negative space.
- **Scannable Enterprise Density in Workbenches**: Audit tables, `Batch Queue`, and `Extracted Fields` keep compact, high-throughput rows so operators process multi-document batches at `1440x900` without horizontal clipping (`scrollWidth <= clientWidth`) or vertical overflow.

### E. Strict Anti-Slop Rules
1. **Max 4 Elements per KPI Card (`StatBentoTile`)**: (1) icon pill, (2) concise title, (3) `tabular-nums` value, (4) single-line semantic delta (+ optional quiet `⋯` overflow `SurfacePopover`).
2. **Zero Raw Emojis in UI Chrome**: Use crisp 1.5px–1.75px stroke geometric SVGs everywhere. Never put raw Unicode emojis in buttons, headers, badges, or menus.
3. **Single Primary CTA per View**: One unmistakable primary action button per screen or modal. Secondary actions stay quiet and solid-outlined.
4. **Inline Feedback Inside Cards & Modals**: Confirmations, validation warnings, and progress receipts render directly inside the relevant card or modal footer slot (`SurfaceModal` `feedback` slot) — never orphaned corner toasts.
5. **Tabular Numerals Everywhere**: Apply `font-variant-numeric: tabular-nums` to all currency totals, counts, percentages, confidence scores, invoice numbers, and timestamps.
6. **Accessibility & Motion Fallbacks**:
   - Honor `@media (prefers-reduced-motion: reduce)` by disabling spring scale/translate animations in favor of short opacity cross-fades.
   - Maintain keyboard accessibility (`Escape` dismissal, `role="switch"`, `role="dialog"`, `role="menu"`, `aria-pressed`, visible focus rings).

## 3. Canonical Token Sheet & Primitives
- **Tokens**: `apps/web/styles/meintx-glass-tokens.css` (imported in `apps/web/app/globals.css`, scoped to `[data-theme="daylight"]` and `[data-theme="carbon"]`).
- **Primitives** (`apps/web/components/ui/apple-glass/`):
  - `SurfaceCard` / `GlassCard` (`variant: 'bento' | 'inset' | 'elevated'`)
  - `SurfacePopover` / `GlassPopover` & `PillMenuItem` (viewport auto-clamped opaque popover with full-pill `#007AFF` / `#0A84FF` active/hover state)
  - `SurfaceModal` / `GlassModal` (concentric opaque sheet with spring `cubic-bezier(0.22, 1, 0.36, 1)`, ESC/backdrop dismiss, inline `feedback` slot)
  - `SegmentedPill` (solid elevated sliding thumb: `#FFFFFF` on `#E9EEF5` in Daylight; `#252D3F` on `#10141D` in Carbon)
  - `AppleSwitch` (tactile `role="switch"` toggle)
  - `StatBentoTile` (strict 4-slot KPI tile + optional `⋯` `SurfacePopover` menu)
- **Live Specimen & Audit**: `/design-system` (`apps/web/app/(workspace)/design-system/page.tsx`) + `apps/web/e2e/design_system_glass.spec.ts`.
