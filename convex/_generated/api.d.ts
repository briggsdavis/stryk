/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as analytics from "../analytics.js";
import type * as access from "../access.js";
import type * as auth from "../auth.js";
import type * as catalog from "../catalog.js";
import type * as http from "../http.js";
import type * as inquiries from "../inquiries.js";
import type * as marketing from "../marketing.js";
import type * as pages from "../pages.js";
import type * as shopify from "../shopify.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  analytics: typeof analytics;
  access: typeof access;
  auth: typeof auth;
  catalog: typeof catalog;
  http: typeof http;
  inquiries: typeof inquiries;
  marketing: typeof marketing;
  pages: typeof pages;
  shopify: typeof shopify;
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
