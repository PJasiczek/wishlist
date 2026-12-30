/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as lib_buying from "../lib/buying.js";
import type * as lib_categories from "../lib/categories.js";
import type * as lib_currency from "../lib/currency.js";
import type * as lib_lowest from "../lib/lowest.js";
import type * as lib_offerUpdates from "../lib/offerUpdates.js";
import type * as lib_pageReader from "../lib/pageReader.js";
import type * as lib_perfumeReader from "../lib/perfumeReader.js";
import type * as lib_perfumes from "../lib/perfumes.js";
import type * as lib_priceAlert from "../lib/priceAlert.js";
import type * as lib_productImages from "../lib/productImages.js";
import type * as lib_productName from "../lib/productName.js";
import type * as lib_robots from "../lib/robots.js";
import type * as lib_seenPrice from "../lib/seenPrice.js";
import type * as lib_shopLinks from "../lib/shopLinks.js";
import type * as lib_shopPage from "../lib/shopPage.js";
import type * as lib_shops from "../lib/shops.js";
import type * as lib_sizes from "../lib/sizes.js";
import type * as offers from "../offers.js";
import type * as pages from "../pages.js";
import type * as prices from "../prices.js";
import type * as products from "../products.js";
import type * as rates from "../rates.js";
import type * as shopLinks from "../shopLinks.js";
import type * as shops from "../shops.js";
import type * as updates from "../updates.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  "lib/buying": typeof lib_buying;
  "lib/categories": typeof lib_categories;
  "lib/currency": typeof lib_currency;
  "lib/lowest": typeof lib_lowest;
  "lib/offerUpdates": typeof lib_offerUpdates;
  "lib/pageReader": typeof lib_pageReader;
  "lib/perfumeReader": typeof lib_perfumeReader;
  "lib/perfumes": typeof lib_perfumes;
  "lib/priceAlert": typeof lib_priceAlert;
  "lib/productImages": typeof lib_productImages;
  "lib/productName": typeof lib_productName;
  "lib/robots": typeof lib_robots;
  "lib/seenPrice": typeof lib_seenPrice;
  "lib/shopLinks": typeof lib_shopLinks;
  "lib/shopPage": typeof lib_shopPage;
  "lib/shops": typeof lib_shops;
  "lib/sizes": typeof lib_sizes;
  offers: typeof offers;
  pages: typeof pages;
  prices: typeof prices;
  products: typeof products;
  rates: typeof rates;
  shopLinks: typeof shopLinks;
  shops: typeof shops;
  updates: typeof updates;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
