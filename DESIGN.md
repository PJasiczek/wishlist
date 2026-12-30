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
| `warning` | `#ffd479` | Prices that need attention, always next to words |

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
- The Shops heading grows from `text-4xl` to `text-5xl`, the product name on its page from
  `text-3xl` to `text-5xl`. Updates stays at `text-4xl`. None of them has a tag.
- Section headings use `text-xl` and semibold weight. Category shelves and the sections of
  the Updates page use `text-2xl`.
- Product names on cards use `text-lg`, medium weight, and snug line height.
- Card prices use `text-2xl`, medium weight, and tabular numerals.
- Supporting copy uses `text-sm` or the default body size; small labels use
  `text-xs`.
- Allow long names and links to wrap. Do not hide essential information to
  preserve equal card heights.

## Layout and shape

Page content has a maximum width of **1440 px**, centered with **16 px** horizontal
padding, increasing to **32 px** at `sm`. Pages with the sidebar use **48 px** at `lg`, and
Updates is capped at **1100 px**.
The sticky header spans the window and is **84 px** high. It contains the home link and
brand; its tagline is hidden on small screens. Scroll padding accounts for the header.

A sticky [sidebar](src/components/app-sidebar.tsx) links to All, Fragrances, Shops and
Updates. It is **64 px** wide, **102 px** from `sm`. Its links are icons with an accessible
name and a visible label on hover and focus. The current one has `aria-current="page"`
with a lime border and icon. Updates also shows the number of new price alerts, and its
accessible name includes that number. The product page has no sidebar, only a link back to
the wishlist.

On large screens, the home introduction and URL form sit in two columns; on
smaller screens they stack. The product list uses an auto-filling grid with a
**17 rem** minimum card width, capped at the available width, and **20 px** gaps.
The layout must remain usable at **320 px** and when text wraps.

The base radius token is **16 px**. Product cards use **20 px**, their photo
frames **16 px**, and the product page photo uses `rounded-3xl`. Buttons, filters,
and range controls are pill shaped. Preserve the existing spacing rhythm:
compact spacing inside controls, generous separation between page sections.

Every scrollbar, on the page and inside dialogs, is the same thin pill in `input` on a transparent
track, without arrows. It turns `muted-foreground` on hover. The rule is global in the stylesheet,
so do not style scrollbars per component. High contrast mode keeps the system scrollbar.

## Brand and product imagery

Brand assets live in [`public/`](public/). The shared header uses `logo.svg` at
**215 × 55 px**, which puts the symbol at **44 × 44 px**. The name hangs from the symbol on
a string, on a paper tag like the one in the page titles. This is variant N in
[the logo mocks](docs/design/2026-12-28-logo/logo.html). Its alt text, "Wishlist", names the
home link.

The letters are Unbounded Bold converted to outlines, so the app does not load the font.
Do not use Unbounded anywhere else. `favicon.svg` holds the symbol alone, and
[`docs/logo-light.svg`](docs/logo-light.svg) is the logo with a dark string for the README on
light backgrounds. When the symbol changes, update it in all three files.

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

Removing takes two steps. Remove changes in place into a destructive Remove and a Keep
button, and focus moves to the first of them.

### Disclosures

Use [`Disclosure`](src/components/ui/disclosure.tsx) for anything that expands, variant A in
[the disclosure mocks](docs/design/2026-12-28-disclosure/disclosure.html). It is a native
`<details>` with a chevron in a 28 px circle that turns when open. The summary is at least
44 px high and can show a count after its label. From `sm` the content lines up with the
label.

### Product cards

Keep the reading order in [`ProductCard`](src/components/product-card.tsx):
photo and status badge, product name, category and size, shop, price, price change,
how the price is updated, sparkline, then the Category & size and Remove actions. The move
handle sits on the photo. Do not show the brand above the product name, here or on the
product page: only some shops provide it, so cards would differ.

The product-name link stretches across the card. The removal button sits above
that link as a separate control. Preserve independent keyboard access and the
focus outline around the card when changing its structure.

Show the lowest price in PLN when available and the original foreign price as
supporting information. Missing prices display “No price yet”. Multiple-shop products
state “Lowest of N shops” next to the shop, under the name on cards and under the price on
the product page.

### Price updates

[`PriceUpdateLabel`](src/components/price-update-label.tsx) says how a price is kept up to
date, on cards and in the offers list. An icon and a label come first, with a line of detail
under them.

| Label | Icon | Detail |
| --- | --- | --- |
| Automatic | Refresh | When it was last checked |
| Automatic, not working | Warning triangle, in `warning` | Why the last checks failed |
| Manual, with its age | Pencil | Why it can't be automatic, or “Price entered by you” |

The label is text under the price, not a badge on the photo. The words carry the meaning.

### Offers that can't be bought

[`OfferStatusBadge`](src/components/offer-status-badge.tsx) says “Out of stock” or “Link no longer
works”, variant B in [the offer status mocks](docs/design/2026-12-30-offer-status/offer-status.html).
It is about the shop with the lowest price. It sits on the photo, on cards and on the product page,
next to the price there, and on each affected row of the offers list. The photo turns grey, but the
badge carries the meaning.

- A dead link wins over stock. A shop that doesn't publish its stock gets no badge.
- These offers still count towards the lowest price, its history and alerts.
- When another shop surely has the product, the card adds “In stock at … for …”.
- With a dead link, “Last price from” and its date replace the price update label.
- On the product page the shop link is no longer the lime button. A dead link gets Replace link
  in its place.

### Product page

The page is variant B in
[the product page mocks](docs/design/2026-12-28-product-page/product-page.html). From `md` the
photo sits in the left column and stays in view while the details scroll beside it, unless the
window is too short to fit it with its button. The photo uses the same warm surface as the home
cards. The details run in one column: name, EAN and date added, size and description, product
actions, price, price history, then offers. Fine lines separate the sections instead of cards.
The price section holds the lowest price, its shop, the buy link, Check prices now and the
optional target price.

Product actions are one wrapping row under the name, variant A in
[the product action mocks](docs/design/2026-12-28-product-actions/product-actions.html).
Rename and Category & size come first. Remove is last, without an outline, and moves to the
right edge at `lg`. Change photo stays under the photo.

In the offers list, Open stays in the row next to the one repair the offer may need: Update price
or Replace link. Save to Shops, Try automatic checks and Remove are in a More actions menu. A shop
that is already saved shows an “In Shops” link instead. Removing an offer moves focus to the
Offers heading.

### Buying next

The section between the home introduction and the collection holds the products to buy, in
buying order. It is based on variant C in
[the buying mocks](docs/design/2026-12-30-buying-next/buying-next.html), with one change: money
is saved for each product, not in one shared amount.

- One form adds any amount to any product on the list. A leading minus takes money back, and
  Undo reverses the last change.
- Products are chosen in a modal with a search field, both when adding to the list and when
  picking what the money is for. It searches names and shops, and ignores Polish diacritics.
- One bar shows every product, variant D in
  [the progress bar mocks](docs/design/2026-12-30-buying-next/progress-bar.html). Each product has
  a line, as long as its share of the total price, that leads to its photo. The number and the
  percent stand under it. Lines wrap when they no longer fit.
- The fill is the paper neutral, since lime is for actions. With enough saved it turns
  `price-down` green, and the photo gets a green outline and a check.
- Each product's row repeats its line between the amount to go and the amount saved.
- The first product that still needs money is always on show. The others are in a
  [disclosure](#disclosures).
- The amount to go is the lowest tracked price minus the savings, so it follows the price.
- Taking a product off the list keeps its savings for when it is added again.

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

### Updates

The Updates page (`/updates`) is variant A in
[the price alert mocks](docs/design/2026-12-27-price-alerts/price-alerts.html). Price alerts
come first, grouped by day, then prices to check. Both use the same row with a 64 px photo,
the product name, details, and a price or an action. Alerts already seen move to an
Earlier alerts disclosure. Reasons to check a price use `warning` text. When an action
removes its own button or row, focus moves to the section heading.

### Add to Wishlist window

The bookmark opens a small window (`/add`), variant B in
[the browser mocks](docs/design/2026-12-27-add-from-browser/add-from-browser.html). It has one
column up to `max-w-lg` and no header or sidebar. It shows what was read and saves only
after the user confirms. Focus starts on the price field when the price is missing,
otherwise on the heading.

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
buttons expose `aria-pressed`. The default range is 90 days. While the price has never moved, one
sentence replaces the statistics, which would all repeat the same amount.

The chart fills its column and is drawn at that width, so its labels stay readable on a phone.
The time axis always shows the first and last date of the range, with month names between them
where they fit.

A saved target price is a dashed line with its own label, and the price axis always includes it.

The chart has a text description and a “Show data as a table” [disclosure](#disclosures). The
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
  **180 ms** and hover decoration is limited to hover-capable devices. Disclosures open
  over **200 ms** where the browser supports it, otherwise at once.
- Respect `prefers-reduced-motion`: the stylesheet disables animations,
  transitions, and smooth scrolling in that mode. That reset does not reach
  `::details-content`, so the disclosure animation is set only under
  `prefers-reduced-motion: no-preference`.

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
