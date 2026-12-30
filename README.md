<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs/logo-light.svg">
    <img src="public/logo.svg" alt="Wishlist" width="352" height="90">
  </picture>
</h1>

**Paste a shop link. Get the photo, the description and the lowest price. Watch the price over time.**

[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154)](https://tanstack.com/start)
[![Convex](https://img.shields.io/badge/backend-Convex-ee342f)](https://convex.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-38bdf8)](https://tailwindcss.com)
[![WCAG 2.2 AA](https://img.shields.io/badge/a11y-WCAG%202.2%20AA-2ea44f)](docs/accessibility.md)

[Features](#features) • [How it works](#how-it-works) • [Getting started](#getting-started) • [Project structure](#project-structure)

<img src="docs/screenshots/list.png" alt="The wishlist with a Buying next section, category shelves, price filters, and updates, category and sort menus. Buying next has a form for adding money and one bar for three products: Salomon XT-6 with enough saved, ORBEA Terra H45 1X at 70% and a Playseat at 12%. The ORBEA is on show with 1799 PLN to go. The sidebar bell shows 1 new price alert. The collection totals 10 154 PLN and each shelf shows its product count and total, such as Sport & outdoors with 2 products for 8998 PLN. Product cards show saved sizes, prices, price changes, whether the price updates automatically or by hand, and a handle for moving the card. Two cards have a grey photo and a badge: the Accolade sweatpant is Out of stock, with a line saying it is in stock at zalando.pl for 599 PLN, and the Playseat says Link no longer works, last price from 24 Dec 2026." width="800">

</div>

Wishlist is a personal app for things I'd like to buy. You paste a link to a product page and it reads the name, the photo, the description and the price straight from the shop. Once a day it checks every price again, converts foreign currencies to PLN with the official NBP rate and adds a point to the price history.

It runs for free. There is no paid price API, no account and no card on file. The backend fits the Convex free plan and the exchange rates come from the public NBP API.

## Features

- **Add by link.** Paste a product URL from a Polish or EU shop. The app reads the schema.org `Product` block that most shops publish for Google (JSON-LD or microdata), or Open Graph price tags. Tracking parameters are removed from the link. There is no per-shop parser.
- **Add from the browser.** Some shops, such as Allegro and Media Expert, block our server but open fine in your browser. Drag the **Add to Wishlist** bookmark from under the add field to your bookmarks bar, then click it on a product page. A small window shows what it read, and nothing is saved until you confirm. On a product you already track, it offers the new price instead. The app has to be running.
- **Rename a product.** Shop names are often long or cluttered. Use **Rename** on the product page to give a product your own name of up to 200 characters. Its shops, prices and history stay as they are.
- **Manual price when a shop blocks reading.** If the page won't load or has no price, the product is still added and you type the price in PLN, EUR or USD. It's marked "Manual" and you can update it later. A price you paste or type with a dot is rewritten with a decimal comma, so `5,999.00` becomes `5999,00`.
- **Polish price format.** Prices use a decimal comma and put the currency code after the amount, for example `12 999,50 PLN` or `198,90 EUR`.
- **Several shops per product.** Add the same product from another shop. The card shows the cheapest offer, compared in PLN.
- **Daily price check.** A Convex cron runs at 04:00 UTC, refreshes NBP rates and re-reads every page-based offer on the main wishlist. Fragrance prices refresh only on demand.
- **Price alerts.** The bell in the sidebar opens Updates (`/updates`). A check adds an alert when the lowest price drops by 5% or more, reaches the target price you set on the product page, or a product is back in stock. A drop of 50% or more asks you to check the price first, because it is often a misread page.
- **Prices to check.** Updates also lists prices you keep yourself that are 14 days old, shops that couldn't be read 3 times in a row, and dead links, which you can replace there.
- **Out of stock and dead links.** When you can't buy from the cheapest shop, the photo turns grey and a badge says "Out of stock" or "Link no longer works". If another shop has the product, the card names it with its price. The offer still counts toward the lowest price and the history. On the product page, **Replace link** swaps a dead link for a new one. A shop that doesn't publish its stock gets no badge.
- **Automatic or manual.** Every card says how its price is updated and when, and why a manual one can't be automatic. After 3 failed daily checks in a row an offer becomes manual and its shop is no longer asked. **Try automatic checks**, in the offer's menu on the product page, switches it back if the page can be read. The **Updates** menu above the list filters it to automatic, not working or manual prices.
- **Price history.** Each product page has a step chart with 30 days, 90 days and all-time ranges, the lowest and highest price, and a "Show data as a table" view. Your target price is drawn on the chart. The photo stays in view while you scroll through the price, the history and the offers.
- **Buying next.** Pick the products you plan to buy with **Add from collection**, searching by name or shop, and put them in order. Add any amount to any of them and see how much is left to the current lowest price, for each product and for the whole list. The first product that still needs money stays in view with a link to its cheapest offer, the others are folded. Start an amount with a minus to take money back.
- **Categories.** Create, rename and delete categories from the collection actions menu. Products appear on category shelves. Each shelf and the whole collection show the sum of current lowest prices in PLN. Select a category to narrow the list and add new products to it. Deleting a category moves its products to Uncategorized and keeps their price history.
- **Move and reorder.** Drag a card by its handle to a new place or another category. Or click the handle, or press Enter on it, and move the card with the arrow keys or the buttons in the bar at the bottom of the window. **Undo** or Ctrl+Z puts it back. Dragging within a category works in **My order**, the default sort.
- **Saved sizes.** Save an optional clothing size from XXS to XXXL or One Size in Clothing and Clothing & accessories. Shoes supports EU sizes from 20 to 50 in half-size steps. Change category and size from a card or product page. Moving to a different category type or deleting the category clears the saved size. Sizes are personal notes, not shop availability checks.
- **Filter and sort.** Show all products, only those whose price dropped, or those at their lowest price. Sort by your own order, date added, biggest drop or price within each category shelf. Category, filters and sort live in the URL, so a filtered view can be bookmarked.
- **Your own product photos.** Replace a shop photo with a JPG, PNG or WebP upload up to 5 MB, or a direct HTTPS image link. Preview the replacement before saving and restore the shop photo later.
- **Fragrance ranking.** Open Fragrances in the sidebar and paste a PerfumeHub link. Confirm the name, brand, volume and price, with manual entry when reading fails. Rank your next purchases by dragging or using arrow buttons, refresh prices on demand, and undo a removal. This separate list has no daily price checks or price history.
- **Shops.** Open Shops in the sidebar (`/shops`) to keep links to shops you like, sorted into your own categories in a side rail. Paste a link and the shop's name and icon are read from its page. Add an optional note, edit, move or delete a shop. Each shop is saved once per domain. A shop lists the wishlist products you track there. On a product page, offers from saved shops are tagged, other offers have Save to Shops in their menu, and "Check your other shops" lists saved shops that don't track the product yet.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/product.png" alt="ORBEA Terra H45 1X product page. The photo is on the left. On the right, one column holds Rename, Category & size and Remove, the lowest price of 3 shops at 5999 PLN, a target price of 5500 PLN, a price history chart with the target as a dashed line, and three automatically checked offers, two of them tagged In Shops."></td>
    <td width="50%"><img src="docs/screenshots/product-manual-price.png" alt="Salomon XT-6 product page with saved size EU 42, a manually entered price of 608 PLN and price history. The offer says Manual, 2 days ago, shop blocks automatic checks, and has Update price and Open next to a menu with more actions."></td>
  </tr>
  <tr>
    <td align="center">Price history read from the shop page</td>
    <td align="center">A shop that blocks reading, priced by hand</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/product-out-of-stock.png" alt="Accolade Straight Leg Sweatpant product page with a grey photo and an Out of stock badge on the photo, next to the 548 PLN price and on the aloyoga.com offer. The shop button says Open aloyoga.com instead of Buy. The second offer, zalando.pl at 599 PLN, says In stock."></td>
    <td width="50%"><img src="docs/screenshots/product-dead-link.png" alt="Playseat Formula Instinct product page with a grey photo and a Link no longer works badge. Under the 2999 PLN price it says Last price from 24 Dec 2026, paste a new link to keep tracking it. Replace link is the main button, next to Open old link."></td>
  </tr>
  <tr>
    <td align="center">Sold out at the cheapest shop, in stock at another</td>
    <td align="center">A dead link, waiting for a new one</td>
  </tr>
</table>

<img src="docs/screenshots/list-filtered.png" alt="Buying next above the collection, and the Shoes category selected with the Price dropped filter and Biggest drop sort. The Shoes shelf totals 608 PLN and the Salomon XT-6 card shows EU 42, a five percent price drop and a manual price from 2 days ago." width="800">

### Categories and sizes

Use the collection's three-dot menu to manage categories. Use **Category & size** on a product to change its assignment and save a size. Renaming a category to a different size type also clears its products' saved sizes.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/categories.png" alt="Manage categories dialog with Create category, Rename and Delete controls, product counts and suggested categories."></td>
    <td width="50%"><img src="docs/screenshots/category-size.png" alt="Category and size dialog for Salomon XT-6 with Shoes selected and EU size 42, accepting half sizes from 20 to 50."></td>
  </tr>
</table>

### Fragrances

The fragrance ranking is a separate purchase queue. Its prices are readings from PerfumeHub or values you enter yourself, rather than a comparison of the shops tracked on the main wishlist.

<img src="docs/screenshots/fragrances.png" alt="Fragrance purchase ranking with a PerfumeHub link form, numbered entries, prices and controls to drag, move up or down, refresh a price and remove an entry." width="800">

### Shops

The Shops tab keeps the shops you like to buy from. Group them in categories in the side rail, search by name, domain or note, and open a shop's tracked products to see what you're watching there and where it's cheapest.

On a product page, offers from saved shops are tagged with their shop category. **Save to Shops**, in the offer's menu, saves any other offer's shop. **Check your other shops** lists saved shops that don't track the product yet, so you know where else to look.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/shops.png" alt="The Shops tab with a category rail for Bikes, Electronics, Shoes and clothing and Uncategorized. Six shop cards show the domain, category, an optional note and tracked products with their PLN prices."></td>
    <td width="50%"><img src="docs/screenshots/product-shops.png" alt="Offers on the ORBEA Terra H45 1X page. Two offers are tagged In Shops, Bikes. The menu of the third is open and shows Save to Shops and Remove. Below, Check your other shops lists x-kom, Alo Yoga, Footshop and Allegro by category."></td>
  </tr>
  <tr>
    <td align="center">Saved shops and what you track there</td>
    <td align="center">Saved shops on a product page</td>
  </tr>
</table>

The screenshots use demonstration data rendered with the app's components.

## How it works

```mermaid
flowchart LR
  A[Paste a shop link] --> B{Page readable?}
  B -- yes --> C[Product with price<br>from JSON-LD / Open Graph]
  B -- no --> D[Product with name and photo<br>you enter the price]
  C --> E[(Convex)]
  D --> E
  F[Daily cron 04:00 UTC] --> G[Refresh NBP rates]
  G --> H[Re-read page-based offers]
  H --> E
  E --> I[Lowest price in PLN<br>+ price history]
```

The fetcher sends an honest User-Agent, makes one request per offer per day and skips any page that `robots.txt` disallows. Shops whose terms forbid bots are listed in `convex/lib/shopPage.ts` and never requested. An offer whose link stopped leading to the product says so instead of looking blocked. Prices are stored in the shop's own currency as integers in minor units. The PLN value is computed at check time and saved with the check, so old history doesn't shift when exchange rates move.

> [!NOTE]
> "Lowest price" means the lowest among the shops you track for that product, not the lowest on the internet. When a product has more than one shop, the card and the product page say "Lowest of N shops".

> [!IMPORTANT]
> Some shops block plain server requests (Cloudflare and similar). In tests, x-kom, MediaMarkt.pl and Centrum Rowerowe could be read. Komputronik, Carrefour and eBay could not. Products from blocked shops still work, but you keep their price up to date yourself, by typing it or with the **Add to Wishlist** bookmark.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | [TanStack Start](https://tanstack.com/start) (React 19, Vite 8.4), TanStack Router and React Query |
| UI | Tailwind CSS v4, shadcn/ui with Radix, Zalando Sans font, lucide icons |
| Backend, database, cron | [Convex](https://convex.dev) 1.52 with `@convex-dev/react-query` for SSR prefetch |
| Exchange rates | [NBP Web API](https://api.nbp.pl/), table A |
| Tests and lint | Vitest, ESLint with `jsx-a11y`, `tsc --noEmit` |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 22 or newer
- [pnpm](https://pnpm.io)

### Run locally

```bash
git clone https://github.com/PJasiczek/wishlist.git
cd wishlist
pnpm install

# Terminal 1: start Convex. The first run asks you to log in or use a local
# deployment, then writes CONVEX_DEPLOYMENT and VITE_CONVEX_URL to .env.local.
npx convex dev

# Terminal 2: start the app on http://localhost:3000
pnpm dev
```

> [!TIP]
> Prices in EUR or other foreign currencies need NBP rates, which load with the first price check. To fetch them right away, run `npx convex run rates:refresh`.

### Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the dev server on port 3000 |
| `pnpm build` | Builds the app for production |
| `pnpm preview` | Serves the production build |
| `pnpm lint` | Runs ESLint and the TypeScript compiler |
| `pnpm test` | Runs the Vitest suite once |

## Project structure

```
convex/
  schema.ts          products, categories, offers, priceChecks, alerts, rates, perfumes, shops, shopCategories
  products.ts        products, categories, sizes, photos and fragrance ranking
  offers.ts          add a shop, update a price, find an offer by its page, remove a shop
  shops.ts           saved shops and their categories (Shops tab)
  shopLinks.ts       saved shops matched with tracked offers by domain
  prices.ts          price checks, alerts and the daily run
  updates.ts         price alerts and offers that need a check (Updates page)
  pages.ts           reads shop and PerfumeHub pages
  rates.ts           NBP exchange rates
  crons.ts           daily check at 04:00 UTC
  lib/               page reader, robots.txt, currency, categories, sizes, photos, savings (with tests)
src/
  routes/            home list, the product page, Shops, Updates and the Add to Wishlist window
  components/        cards, forms, Buying next, moving products, photos, fragrance ranking, price charts
  lib/               money formatting, list filters, chart math (with tests)
docs/
  accessibility.md   the accessibility checklist the UI follows
  design/            plans and mocks, one dated folder per change
DESIGN.md            the visual language and interaction rules
```

## Accessibility

The UI targets WCAG 2.2 level AA, plus 2.3.3 and 2.5.5 from AAA. Products and fragrances can be moved with buttons as an alternative to dragging, and products with arrow keys too. Category and photo dialogs support keyboard navigation and return focus when closed. A price change always has an arrow and text, not only a color. The history chart has a table version. Touch targets are at least 44 px, and animations and transitions turn off under `prefers-reduced-motion`. The full checklist is in [`docs/accessibility.md`](docs/accessibility.md), and the design rules are in [`DESIGN.md`](DESIGN.md).
