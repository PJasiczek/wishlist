# Wishlist design system

This document describes the current visual language and interaction conventions
of Wishlist. It is a reference for extending the existing UI, not a proposal for
a new design.

The selected direction is **variant A**: framed charcoal cards, lime primary
actions, large product photography, and a rounded “w” symbol with a sparkle.
See the [original variants](docs/design/2026-11-03-wishlist-redesign/wishlist-redesign.html)
and the [selection and implementation notes](docs/design/2026-11-03-wishlist-redesign/implementation.md).

## Product principles

- Make saving a product by URL the main entry point.
- Let photography identify the product and price explain its current status.
- Keep the hierarchy clear: product name, lowest tracked price, shop, then history.
- Be precise about price claims. “Lowest” refers to tracked shops or recorded
  history, not the whole market. Identify prices entered manually.
- Make the same information available to keyboard, touch, and screen reader users.

## Color and surfaces

The app currently uses a dark theme. Semantic tokens live in
[`src/styles.css`](src/styles.css) and are exposed through Tailwind's theme mapping.
Use those tokens for new UI rather than repeating color literals.

| Token | Value | Purpose |
| --- | --- | --- |
| `background` | `#0b0e11` | Base semantic background |
| `foreground` | `#f3f5f7` | Primary text |
| `card`, `popover` | `#191d23` | Raised surfaces |
| `primary`, `ring` | `#c5ff63` | Main action, selected controls, focus |
| `primary-foreground` | `#0b0e11` | Text on lime and destructive buttons |
| `secondary`, `muted` | `#16181d` | Supporting surfaces |
| `muted-foreground` | `#b3bac5` | Supporting text |
| `accent` | `#1d2026` | Secondary hover surfaces |
| `border` | `#454d58` | General borders and chart grid |
| `input` | `#68727f` | Input borders |
| `price-down` | `#91ed9a` | Price decreases |
| `price-up`, `destructive` | `#fca5a5` | Price increases and destructive actions |

The rendered page layers restrained radial lighting over a `#090c0e` base.
Cards and the header use dark gradients, fine borders, subtle inset highlights,
and soft shadows. These treatments are defined by the `wishlist-*` classes in
the stylesheet. They provide depth without replacing focus indicators or
meaningful control boundaries.

Reserve lime for actions and selected states. Pair green and red price changes
with direction and text; color alone must never carry meaning.

## Typography

Use **Zalando Sans Variable**, followed by the system sans-serif fallback. Use the
existing Tailwind typography classes rather than adding another type scale.

- The home and perfume headings grow from `text-4xl` to `text-6xl`, with semibold
  weight, tight tracking, and a compact line height. Their second line sits on a
  price tag (`wishlist-title-tag`), variant C in
  [the title mocks](docs/design/2026-12-28-titles/titles.html). The tag is decorative,
  so it uses the warm photo neutral rather than lime.
- Do not put small labels above titles, names or prices. Details go under them.
  Group headings use normal case, not uppercase.
- Section headings use `text-xl` and semibold weight.
- Product names on cards use `text-lg`, medium weight, and snug line height.
- Card prices use `text-2xl`, medium weight, and tabular numerals.
- Supporting copy uses `text-sm` or the default body size; small labels use
  `text-xs`.
- Allow long names and links to wrap. Do not hide essential information to
  preserve equal card heights.

## Layout and shape

The shared header and home content have a maximum width of **1440 px**, centered
with **16 px** horizontal padding, increasing to **32 px** at `sm`.
The sticky header contains the home link and brand; its tagline is hidden on
small screens. Scroll padding accounts for the header.

On large screens, the home introduction and URL form sit in two columns; on
smaller screens they stack. The product list uses an auto-filling grid with a
**17 rem** minimum card width, capped at the available width, and **20 px** gaps.
The layout must remain usable at **320 px** and when text wraps.

The base radius token is **16 px**. Product cards use **20 px**, their photo
frames **16 px**, and price-history panels use `rounded-3xl`. Buttons, filters,
and range controls are pill shaped. Preserve the existing spacing rhythm:
compact spacing inside controls, generous separation between page sections.

## Brand and product imagery

Brand assets live in [`public/`](public/). The shared header uses `favicon.svg`
at **44 × 44 px**, alongside the Wishlist wordmark. The symbol is decorative
when the adjacent text already names the link.

Product cards use a square photo frame and `object-contain` so the whole product
remains visible. The image is positioned absolutely within the frame, so its
proportions cannot stretch the frame's grid row and crop it. Images have 5%
internal padding and use multiply blending over a warm neutral surface. Empty
photo frames remain dark and show product initials. Badges sit at the upper left
of the photo.

Product-card photos use empty alt text because the adjacent linked name already
identifies the product. For other image contexts, choose alt text according to
the image's purpose; meaningful information needs a text alternative.

## Components and interactions

### Actions and fields

Reuse [`Button`](src/components/ui/button.tsx) and
[`Input`](src/components/ui/input.tsx). The default button is lime with dark
text. Secondary and outline variants support less prominent actions; ghost and
link variants suit lightweight actions. Destructive buttons use pale red with
dark text.

Buttons have a **44 px** height; icon buttons are **44 × 44 px**. Keep visible
field labels, validation messages, disabled states, and progress feedback.
Placeholder text supplements a label rather than replacing it.

### Product cards

Keep the reading order in [`ProductCard`](src/components/product-card.tsx):
photo and status badges, product name, shop context, price, price change,
sparkline, and removal action. The move handle sits on the photo. Do not show the
brand above the product name, here or on the product page: only some shops provide
it, so cards would differ.

The product-name link stretches across the card. The removal button sits above
that link as a separate control. Preserve independent keyboard access and the
focus outline around the card when changing its structure.

Show the lowest price in PLN when available and the original foreign price as
supporting information. Missing prices display “No price yet”; manual prices
carry “Price entered by you”. Multiple-shop products state “Lowest of N shops”.

### Moving products

Home cards combine variant A of
[the move mocks](docs/design/2026-12-27-move-products/move-products.html) with variant A of
[the reorder mocks](docs/design/2026-12-27-move-products/reorder-products.html).
A 44 px handle sits at the upper right of the photo.

- **Drag.** A lime line marks the landing place. A different target shelf also gets a lime
  outline, and the card at the pointer names the category, the position and any size the
  move clears. Categories without a shelf on the page appear as slim rows below the others.
- **Click, tap or Enter.** The card lifts and a bar at the bottom of the window moves it.
  Left and right change the position, up and down the category. The page previews each
  step. Done saves, Cancel or Escape puts the card back. The bar is fixed so that its
  buttons stay put while the card moves.

"My order" is the default sort. Products that were never moved follow the time they were
added, newest first. Under any other sort a move changes only the category.

After a move, focus follows the product's handle, or goes to the collection heading if the
current view hides the product. The result message stays until dismissed. Its Undo, also
on Ctrl+Z, restores the category, the position and the size.

### Shops

The Shops tab (`/shops`) uses a category rail, variant B in
[the saved shops mocks](docs/design/2026-12-06-saved-sites/saved-sites.html).
The rail is a `nav` of links with `aria-current="page"`; the selected item adds
a short, straight lime bar inside its left edge and bold weight, so color is not
the only cue. Below `md` the rail becomes a labelled category select. Shop rows
use the card surface, the shop's icon on the same warm neutral as product photos,
and an actions menu with labelled 44 px triggers. The icon is decorative and comes
from the shop's own domain: the icon its page declares (read after each save),
else `/favicon.ico`, else the first letter of the name. No third-party icon
service is called, so the list of saved shops is never sent elsewhere. Shop
links open in a new tab, with an icon and screen-reader text saying so.

### Filters and history

List filters and sorting are stored in the URL so views can be bookmarked.
Selected filters use lime and expose their current state semantically.

[`PriceHistory`](src/components/price-history.tsx) uses a step chart, range
buttons for 30 days, 90 days, and all history, and summary statistics. Range
buttons expose `aria-pressed`. The default range is 90 days.

The chart has a text description and a “Show data as a table” disclosure. The
table contains the full recorded history, independently of the chart range.
Pointer hover readouts supplement that information. With fewer than two chart
points, show the explanatory message instead of a misleading chart.

### Empty and feedback states

Distinguish an empty wishlist from a filter with no results. The former guides
the user to paste a product link; the latter explains that the active filter
has no matches. Use restrained dashed panels and readable supporting copy.
Preserve explicit feedback for loading, submission failures, and manual-price
fallbacks when extending forms.

## Motion and accessibility

The required target is **WCAG 2.2 AA**, plus **2.3.3** and **2.5.5** at AAA.
Read the full [accessibility checklist](docs/accessibility.md) before changing UI.

- Maintain 4.5:1 text contrast, or 3:1 for large text, and 3:1 for meaningful
  graphical elements and control boundaries. Check actual rendered surfaces,
  including gradients and interaction states.
- Keep every action keyboard accessible, with clear focus indicators and no
  focus traps. Do not let the sticky header obscure focused content.
- Prefer native semantics, visible labels, logical headings, and explicit
  selected or expanded states.
- Target at least 44 × 44 px for interactive hit areas.
- Provide text or icons alongside color-coded information and a table
  alternative to the chart.
- Keep motion subtle. Card border and shadow transitions currently last
  **180 ms** and hover decoration is limited to hover-capable devices.
- Respect `prefers-reduced-motion`: the stylesheet disables animations,
  transitions, and smooth scrolling in that mode.

These are requirements, not a claim of certification. The implementation notes
record static checks at desktop and 320 px widths; full live interaction and
screen reader verification remain unverified there.

## Changing the design

Non-trivial visual changes begin with several distinct static mocks and Piotr's
selection before real components change. Store those artifacts under
`docs/design/<yyyy-mm-dd>-<slug>/` and retain rejected variants. Copy-only
changes begin with wording variants for selection.

Keep this document aligned with the implemented design. Update semantic tokens
in the stylesheet, reuse shared components, and record new design decisions in
the corresponding design documentation.
