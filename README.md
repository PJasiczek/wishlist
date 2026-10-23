<div align="center">

<img src="docs/logo.svg" alt="" width="72" height="72">

# Wishlist

**Paste a shop link. Get the photo, the description and the lowest price. Watch the price over time.**

[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154)](https://tanstack.com/start)
[![Convex](https://img.shields.io/badge/backend-Convex-ee342f)](https://convex.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-38bdf8)](https://tailwindcss.com)
[![WCAG 2.2 AA](https://img.shields.io/badge/a11y-WCAG%202.2%20AA-2ea44f)](docs/accessibility.md)

[Features](#features) • [How it works](#how-it-works) • [Getting started](#getting-started) • [Project structure](#project-structure)

<img src="docs/screenshots/list.png" alt="The wishlist home page in the dark Night theme. A field to paste a shop link sits at the top, with filter chips (All, Price dropped, At lowest price) and a sort menu below it. Four product cards follow: a racing seat, sweatpants, Salomon sneakers and a gravel bike, each with a photo, a shop name, a price in PLN, the change since it was added and a small price line." width="800">

</div>

Wishlist is a personal app for things I'd like to buy. You paste a link to a product page and it reads the name, the photo, the description and the price straight from the shop. Once a day it checks every price again, converts foreign currencies to PLN with the official NBP rate and adds a point to the price history.

It runs for free. There is no paid price API, no account and no card on file. The backend fits the Convex free plan and the exchange rates come from the public NBP API.

## Features

- **Add by link.** Paste a product URL from a Polish or EU shop. The app reads the schema.org `Product` block that most shops publish for Google, and falls back to Open Graph price tags. There is no per-shop parser.
- **Manual price when a shop blocks reading.** If the page won't load or has no price, the product is still added and you type the price in. It's marked "Price entered by you" and you can update it later.
- **Several shops per product.** Add the same product from another shop. The card shows the cheapest offer, compared in PLN.
- **Daily price check.** A Convex cron runs at 04:00 UTC, refreshes NBP rates and re-reads every page-based offer.
- **Price history.** Each product page has a step chart with 30 days, 90 days and all-time ranges, the lowest and highest price, and a "Show data as a table" view.
- **Filter and sort.** Show all products, only those whose price dropped, or those at their lowest price. Sort by date added, biggest drop or price. Both live in the URL, so a filtered view can be bookmarked.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/product.png" alt="Product page for the ORBEA Terra H45 gravel bike. A photo with a 'Lowest since added' badge sits next to the name, the EAN, a description from centrumrowerowe.pl and a price box showing PLN 5,999 with 'Buy at centrumrowerowe.pl' and 'Check prices now' buttons. Below is the price history: lowest PLN 5,999, highest PLN 6,799, down 12% since added, and a step chart falling from about 6,800 to 6,000 between September and October. The offers list and an 'Add another shop' field are at the bottom."></td>
    <td width="50%"><img src="docs/screenshots/product-manual-price.png" alt="Product page for Salomon XT-6 sneakers from footshop.pl. The price box says PLN 608, entered by you. The history chart steps down from PLN 640 to 608, 5% less since added. In the offers list the footshop.pl row reads 'Price entered by you' and has an 'Update price' button."></td>
  </tr>
  <tr>
    <td align="center">Price history read from the shop page</td>
    <td align="center">A shop that blocks reading, priced by hand</td>
  </tr>
</table>

<img src="docs/screenshots/list-filtered.png" alt="The wishlist with the 'Price dropped' filter on and the sort set to 'Biggest drop'. Three cards remain, ordered gravel bike (down 12%), racing seat (down 6%) and sneakers (down 5%)." width="800">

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

The fetcher sends an honest User-Agent, makes one request per offer per day and skips any page that `robots.txt` disallows. Prices are stored in the shop's own currency as integers in minor units. The PLN value is computed at check time and saved with the check, so old history doesn't shift when exchange rates move.

> [!NOTE]
> "Lowest price" means the lowest among the shops you track for that product, not the lowest on the internet. When a product has more than one shop, the card and the product page say "Lowest of N shops".

> [!IMPORTANT]
> Some shops block plain server requests (Cloudflare and similar). In tests, x-kom, MediaMarkt.pl and Centrum Rowerowe could be read. Komputronik, Carrefour and eBay could not. Products from blocked shops still work, but you keep their price up to date by hand, and the daily check skips them.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | [TanStack Start](https://tanstack.com/start) (React 19, Vite 8), TanStack Router and React Query |
| UI | Tailwind CSS v4, shadcn/ui with Radix, Geist font, lucide icons |
| Backend, database, cron | [Convex](https://convex.dev) with `@convex-dev/react-query` for SSR prefetch |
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
  schema.ts          products, offers, priceChecks, rates
  products.ts        list, get, add, remove
  offers.ts          add a shop, update a manual price, remove a shop
  prices.ts          price checks and the daily run
  rates.ts           NBP exchange rates
  crons.ts           daily check at 04:00 UTC
  lib/               page reader, robots.txt, currency, lowest-offer logic (with tests)
src/
  routes/            home list and the product page
  components/        cards, forms, price history chart, sparkline
  lib/               money formatting, list filters, chart math (with tests)
docs/
  accessibility.md   the accessibility checklist the UI follows
  design/            plan and mocks
```

## Accessibility

The UI targets WCAG 2.2 level AA, plus 2.3.3 and 2.5.5 from AAA. A price change always has an arrow and text, not only a color. The history chart has a table version. Touch targets are at least 44 px, and the one hover animation turns off under `prefers-reduced-motion`. The full checklist is in [`docs/accessibility.md`](docs/accessibility.md).
