# Design Spec (v2)

Source of truth for all UI. Components use **only** the tokens below. Visual references live in `docs/inspo/` (see `docs/PLAN.md` Section 3).

> **Status:** values marked `proposed` were estimated from the reference screenshots and must be confirmed by the owner before Phase 1 closes. The agent must not change tokens on its own; it proposes a diff and waits. Where a screen has no reference image (marked **no reference**), the agent proposes a layout from these tokens and waits for owner approval. It never invents a reference.

**Skill precedence:** this spec and `docs/inspo/` override any installed design skill's aesthetic opinions. Skills guide craft, accessibility and quality. They never change colours, radii, fonts or layout decisions.

**Changes from v1:** reference names now match the nine real screenshots; added `product-tile-before-after`; removed `lookbook-rail`, `lookbook-hotspots`, `lookbook-desktop-dark` and `nav-dark-two-pill`, which were never supplied; discount badge style locked to solid accent; added cookie consent banner (4.8), admin note (4.9) and hero copy pattern.

---

## 1. Principles

1. **Editorial calm.** Warm neutral canvas, generous whitespace, one accent colour used sparingly.
2. **Product first.** Imagery leads; copy and controls stay quiet. Benefit or detail lines come second.
3. **Thumb-first mobile.** Primary actions live in the bottom 40% of the screen (dock, sticky Add to Bag, drawers).
4. **State is visible.** Out-of-stock, selected, wishlisted, discounted and loading are always distinct states, never colour alone.
5. **Discreet by default.** Neutral wording in notifications, emails and packaging UI.
6. **No pressure.** No countdown timers, fake scarcity or shaming copy anywhere.

---

## 2. Tokens (Tailwind v4)

Put in `apps/storefront/src/styles/globals.css`.

```css
@import "tailwindcss";

@theme {
  /* Colour: surfaces */
  --color-canvas: #F7F5F2;          /* proposed: warm studio background */
  --color-surface: #FFFFFF;         /* cards, sheets, inputs on canvas */
  --color-surface-muted: #F2F2F2;   /* product tiles, chips, search field */
  --color-surface-dark: #161616;    /* notched status card, dark nav variant */

  /* Colour: text */
  --color-ink: #111111;             /* primary text, primary buttons */
  --color-ink-muted: #6B6B6B;       /* secondary text, placeholders */
  --color-ink-faint: #A3A3A3;       /* disabled, struck-through sizes */
  --color-ink-inverse: #FFFFFF;

  /* Colour: lines */
  --color-line: #E6E3DE;            /* hairlines, unselected borders */
  --color-line-strong: #111111;     /* selected outlines */

  /* Colour: accent (single accent) */
  --color-accent: #E11D48;          /* confirmed rose: discounts, wishlist, active order */
  --color-accent-soft: #FDE7EC;     /* percent-off pill background, badges */

  /* Colour: status */
  --color-success: #1F9D55;
  --color-success-soft: #E4F5EA;
  --color-warning: #B7791F;
  --color-danger: #C62828;

  /* Radius */
  --radius-tile: 12px;              /* inputs, size cells, small cards */
  --radius-card: 20px;              /* product tiles, panels */
  --radius-sheet: 28px;             /* drawers, bottom sheets */
  --radius-pill: 9999px;            /* chips, dock, buttons */

  /* Elevation */
  --shadow-dock: 0 8px 30px rgb(17 17 17 / 0.12);
  --shadow-card: 0 1px 2px rgb(17 17 17 / 0.06);
  --shadow-sheet: 0 -10px 40px rgb(17 17 17 / 0.16);

  /* Typography */
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-serif: ui-serif, Georgia, serif;
  --font-mono: ui-monospace, SFMono-Regular, monospace;

  /* Motion */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --duration-fast: 150ms;
  --duration-base: 250ms;
  --duration-slow: 500ms;
}

:root {
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --dock-height: 64px;              /* content bottom padding = dock-height + safe-bottom + 16px */
}
```

### Type scale

| Role | Font | Size / line height | Weight |
| --- | --- | --- | --- |
| Display (lookbook titles, hero) | serif | 40/44 mobile, 64/68 desktop | 400 |
| H1 (page title, PDP product name) | sans | 28/32 | 700 |
| H2 (section) | sans | 20/26 | 700 |
| Body | sans | 15/22 | 400 |
| Body strong (price) | sans | 17/22 | 700 |
| Caption (rating count, helper) | sans | 13/18 | 400, `ink-muted` |
| Label / eyebrow (`TAP A DOT TO SHOP THE PIECE`) | sans | 11/14, letter-spacing 0.12em, uppercase | 600 |
| Rail numbers (01 to 06) | mono or sans | 12/16 | 500 |

Inter loads through `next/font` with `display: swap` for UI. Display text uses the platform `ui-serif` stack, with Apple New York as the intended serif reference and Georgia as a fallback. Do not bundle Apple font files; verify cross-platform rendering.

### Spacing

4px base grid. Page gutters: 16px mobile, 24px tablet, 40px desktop. Content max width 1280px. Product grid gap 12px mobile, 24px desktop.

---

## 3. Layout and navigation

### Breakpoints

Mobile 0 to 767 (design target 390x844). Tablet 768 to 1023. Desktop 1024+ (design target 1440x900).

### Mobile: floating dock (canonical, only nav pattern)

References: `catalog-grid-filters` (frosted dock with cart badge), `nav-ai-orb` (active expanded pill, separate right pill).

- Two floating pieces, centered, 12px above the bottom safe area, height 56 to 64px, `radius-pill`, `shadow-dock`.
- **Left pill:** Home, Search, Saved, Profile. Frosted white (`surface` at 80% with backdrop blur). Active item shows an expanded pill with icon and label; inactive shows icon only.
- **Right pill:** Bag icon with live count badge (`accent` background, white text, hidden at 0). In Phase 8 this contextually swaps to the Fit assistant trigger on PDP.
- Badge updates from server cart state (optimistic update allowed, reconciled to server).
- Hidden on checkout and drawers; sticky bars take over.
- Page content reserves bottom padding so nothing is covered.

### Desktop: top header (**no reference**)

Logo left, primary links (Shop, Lookbook, Sale), search field, Saved, Account, Bag with count. Sticky, `surface` on `canvas`, 1px `line` bottom border on scroll. Agent proposes the layout; owner approves.

---

## 4. Screen specs

### 4.1 Home / Catwalk lookbook

References: `lookbook-mobile` (mobile), `hero-benefit-second` (hero copy). **No reference** for the desktop lookbook or the hotspot dots; the agent proposes those and waits for approval.

- Heading (serif display) plus one-line subhead, e.g. "Six looks, styled head to toe."
- **Hero copy pattern:** lead with the product or look name, benefit or detail line second.
- **Stage:** centered model sharp at full opacity; adjacent models blurred (about 6px) and scaled down, on a flat studio backdrop (`canvas`).
- **Rail:** six segments labelled 01 to 06 with the active segment filled in `ink`; pause/play button; previous/next arrows. Swipe on touch. Keyboard arrows on desktop.
- **Hotspots (no reference):** numbered white dots with a soft pulse ring placed on each product in the look; label `TAP A DOT TO SHOP THE PIECE`. Tapping opens that piece in the drawer.
- **Below stage (mobile):** "In this look" header with piece count, list of pieces, sticky black bar `Add full look to bag · {price} →`.
- **Desktop (no reference):** look rail on the left (piece cards with image, name, price, plus), stage in centre, look number and `Shop the look` link bottom right.
- Light canvas is the default. A dark editorial variant is not used unless the owner chooses it.
- Hotspot coordinates come from the Looks module (Phase 1) and are edited in the admin (Phase 4), never hardcoded.
- Announcement bar and hero slots come from the Content Blocks module (Phase 6), never hardcoded.

### 4.2 In this look drawer

- Mobile: Vaul bottom drawer, `radius-sheet`, handle, max 85% height. Desktop: right Sheet 420px.
- Numbered piece cards (1, 2, 3): thumbnail, name, colour, price, size picker per piece (circular or rounded cells), per-piece stock state.
- Totals row: `Complete the look`, piece count, bundle price (with compare-at if discounted).
- Primary button: full width, `ink` background, `Add full look to bag`. Disabled with reason text until every piece has a valid size.

### 4.3 Search

Reference: `search-history-and-track-order` (left screen).

- Back button, title, rounded search field with filter trigger on the right.
- `History` section: wrapped chips (`surface-muted`, `radius-pill`), persisted per user or session, clear action.
- `Recommended` section: rows with 72px thumbnail, name (bold), meta line (caption), price (accent only if discounted).
- Live results replace the sections while typing.

### 4.4 Catalog grid

References: `catalog-grid-filters`, `product-tile-before-after` (target is the After).

- Search field with clear (x) button.
- Horizontal scrolling filter pills: filter icon, Sort, Size, Color, Price, Category. Pill: `radius-pill`, 1px `line` border, chevron; active filter shows `ink` border and count.
- Result count (caption) and grid/list toggle on one row.
- Product tile: `surface-muted` image area, `radius-card`; wishlist heart top right (outline, filled `accent` when saved); quick-add circular white plus button bottom right of the image; discount badge top left.
- **Discount badge: solid `accent` with white text** (one style only, e.g. `30% off`), computed from compare-at pricing.
- Under the tile: name (regular weight), price (bold; `accent` when discounted), compare-at (struck, `ink-muted`), rating star plus count.
- Quick-add opens a mini sheet with size cells; adding updates the dock badge with no layout shift.
- Filters are URL-synced (`nuqs`).
- Do not carry over from the Before tile: shouting uppercase names, "SALE!" label, full-width Add to Cart button on every tile, green free-shipping text.

### 4.5 Product detail page

References: `pdp-before-after` (target is the After), `pdp-size-grid-fix`.

Order from top: announcement bar (shipping, discreet packaging), gallery, name and subtitle, price block, rating link, colour, size, delivery/returns strip, hygiene notice, details accordion, fit feedback, reviews, related items.

- **Gallery:** swipeable hero, `radius-card`, dot or `n / N` counter pill, wishlist heart, back button. Thumbnails strip on desktop with active border (no reference; agent proposes).
- **Price block:** current price (bold), compare-at (struck), percent-off pill (`accent-soft`).
- **Colour:** circular swatches with active ring and text label beneath.
- **Size grid:** 5 columns mobile for apparel; for bras, two stages (Band row, then Cup row) with cups that are unavailable for the chosen band disabled (no reference; agent proposes the bra picker).
  - Default: `surface`, 1px `line`, `radius-tile`, 48px min height.
  - Selected: `ink` fill, white text.
  - Unavailable: `ink-faint` text, diagonal strike line, not focusable as an option but announced as unavailable. Optional sister-size hint.
- **Size guide:** underlined link aligned right of the Size label; opens modal calculator.
- **Delivery strip:** `surface-muted`, two items (delivery estimate, returns). Hygiene notice appears here for sealed items.
- **Sticky bar (mobile):** price (and shipping note) left, `Add to Bag` black pill right. Becomes a disabled state with message `Select a size` until valid.

### 4.6 Cart and checkout (**no reference**)

- Cart: sheet on mobile, page on desktop; line items with image, name, size, quantity stepper, remove; bundle lines show each piece's size.
- Checkout: single page, stepped sections (Contact, Delivery address, Delivery method, Packaging, Payment, Review). Sticky order total on mobile.
- **Discreet packaging** toggle default on, with a plain-language description.
- Payment: M-Pesa phone input with STK status states (waiting, confirmed, failed, retry); card via provider component.
- Errors inline under fields, in plain language, never colour alone.

### 4.7 Order status

References: `order-status-notch-card`, `search-history-and-track-order` (right screen, timeline only).

- **Notched status card (Home, Profile):** `surface-dark`, notch tab on top with status icon and label (e.g. `Out for delivery`), content row with carrier or order number, a thin progress arc from origin to destination with a filled portion and a dashed remainder, and a pill button `View details`. Colours use `success` for progress on dark.
- **Track order screen:** header with back, status headline, ETA and order number chip, four-step timeline (Accepted, Packing, Dispatched, Delivered) with filled completed steps in `accent`, courier card with call button, full-width primary button `Order received` (enabled only when status allows).
- No map in v1. Ignore the map in the reference.

### 4.8 Cookie consent (**no reference**)

- Appears on first visit, above the dock on mobile (bottom sheet style, `radius-sheet`, `surface`), bottom-left card on desktop. Never covers the primary action of the page it appears on.
- Short plain-language text, three equal-weight actions: `Accept all`, `Reject all`, `Customize`. Reject is as visible and as easy as Accept; same size, same style weight.
- Customize opens a Dialog with toggles: Essential (locked on), Analytics, Advertising. Each toggle has one sentence describing it.
- A `Cookie settings` link in the footer reopens the choice at any time.
- Focus is managed, Escape closes only the customise dialog, and the banner does not trap users away from the page content.
- No tracking request fires until the choice is made and permits it.

### 4.9 Admin

The admin is the stock Medusa Admin extended with the Admin SDK. Custom admin screens use the Medusa Admin's own components and styling. They do not use storefront tokens, so the two stay visually separate.

---

## 5. Components inventory (import first)

| Component | Source |
| --- | --- |
| Button, Input, Badge, Tabs, Accordion, Dialog, Toast, Skeleton | shadcn/ui |
| Drawer (mobile), Sheet (desktop) | shadcn Drawer (Vaul), shadcn Sheet |
| Carousel, lookbook stage | `embla-carousel-react` |
| Transitions | `motion` |
| URL state | `nuqs` |
| Icons | `lucide-react` (stroke 1.75) |

Custom components allowed only for: Dock, ProductTile, SizeGrid, BraSizePicker, LookStage, HotspotDot, OrderStatusNotch, OrderTimeline, ConsentBanner.

---

## 6. States every screen must implement

Loading (skeletons matching final layout), empty (search no results, empty bag, empty wishlist, with a next action), error (retry), offline, and out-of-stock. Reserve image aspect ratios to prevent layout shift (target CLS under 0.05).

---

## 7. Accessibility

- Minimum touch target 44x44px.
- Text contrast at least 4.5:1; check `ink-muted` and `accent` on `canvas`, and white on `accent` for the discount badge.
- Focus rings visible (2px `ink`, 2px offset).
- Drawers trap focus, close on Escape, restore focus.
- Carousels expose pause control and are keyboard operable; respect `prefers-reduced-motion`.
- Size cells and swatches have accessible names including state ("34, unavailable").
- The consent banner is keyboard operable and announced to screen readers.

---

## 8. Verification

For each screen the agent captures Playwright screenshots at 390x844 and 1440x900, places them beside the matching reference from `docs/inspo/` (or the owner-approved proposal where there is no reference), and lists every deviation in the phase report. Deviations are either fixed or approved by the owner. Tokens may not be altered without owner approval.

### Reference files (`docs/inspo/`)

| File | Used for |
| --- | --- |
| `search-history-and-track-order` | 4.3 Search, 4.7 Track order |
| `product-tile-before-after` | 4.4 Product tile |
| `catalog-grid-filters` | 3 Dock, 4.4 Catalog grid |
| `pdp-size-grid-fix` | 4.5 Size grid, delivery strip, sticky bar |
| `pdp-before-after` | 4.5 PDP target (After) |
| `order-status-notch-card` | 4.7 Notched status card |
| `nav-ai-orb` | 3 Dock, right pill |
| `lookbook-mobile` | 4.1 Lookbook, 4.2 In this look |
| `hero-benefit-second` | 4.1 Hero copy pattern |
| `stage-phone-tabs-sizes.jpg` | Proposed Phase 4 reference: mobile category pills, centered stage with neighboring product cards, and a bottom product/size/action bar. Use design-spec tokens only; the wordmark is optional. |
| `lookbook-mobile-stage-controls.jpg` | Proposed Phase 4 reference: mobile stage controls, previous/next arrows, and the active-piece bar with size and Add to bag controls. Use the structure, not the dark/navy/gold palette or browser chrome. |
| `lookbook-desktop-stage.jpg` | Proposed Phase 4 reference: desktop category tabs, centered model stage, side neighbor cards, navigation arrows, and bottom active-piece bar. Use design-spec tokens, not the reference colors. |
| `bag-drawer-mobile.jpg` | Proposed Phase 4 reference: mobile cart drawer hierarchy, delivery progress, cart line item, recommendation row, arrival estimate, and checkout summary. Do not copy `Free shipping included`; follow the delivery exclusions and wording in PLAN-CHANGES.md. |
| `bag-drawer-desktop.jpg` | Proposed Phase 4 reference: desktop right-side drawer, delivery progress, cart line item, recommendation row, arrival estimate, and checkout action. Use design-spec tokens and the delivery rules in PLAN-CHANGES.md. |

---

## 9. Owner decisions needed

| Item | Proposed |
| --- | --- |
| Accent colour | `#E11D48` rose (owner confirmed) |
| Canvas | `#F7F5F2` warm off-white |
| Editorial serif for display type | Apple New York reference; use platform `ui-serif` stack without bundling Apple font files |
| Discount badge style | solid accent with white text (locked in 4.4 unless owner objects) |
| Lookbook theme | light canvas (dark variant optional) |
| Admin brand name and logo | “Luxe & Lace” text wordmark; final graphic logo TBD |
| Desktop layouts, hotspots, bra picker, cart and checkout, consent banner | agent proposes, owner approves (no references) |
