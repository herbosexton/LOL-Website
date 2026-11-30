/**
 * Legacy WordPress URLs still requested on loldispensary.com.
 *
 * Live App Router pages are never redirected. Old URLs with an obvious
 * current page permanent-redirect (301) to that page. Theme-demo pages and
 * WordPress system paths (admin, login, wp-content, wp-includes) are marked
 * gone (410) instead of sent home. Matching ignores a trailing slash and
 * letter case.
 *
 * www.loldispensary.com is folded onto https://loldispensary.com in
 * src/proxy.ts, in the same response as the path decision, so Google does
 * not need a second hop.
 */

export const APEX_ORIGIN = "https://loldispensary.com";
export const WWW_HOST = "www.loldispensary.com";

export type LegacyDecision =
  | { action: "gone" }
  | { action: "redirect"; pathname: string; status: 301 | 308 }
  | { action: "next" };

/** Current pages. A request for one of these must stay on that page. */
const LIVE_EXACT = new Set([
  "/",
  "/shop",
  "/delivery",
  "/contact",
  "/about",
  "/ai-guide",
  "/kulture",
  "/news",
  "/review",
  "/careers",
  "/privacy",
  "/terms",
  "/accessibility",
  "/sitemap.xml",
  "/robots.txt",
]);

/**
 * Old path (no trailing slash, lower case) to the current equivalent.
 * These are 301s. Trailing-slash cleanup of a live page stays 308.
 */
const REDIRECTS: Record<string, string> = {
  "/about-2": "/about",
  "/about-us": "/about",
  "/home": "/",
  "/index.php": "/",
  "/weed-delivery-near": "/delivery",
  "/blog": "/news",
  "/blog-2": "/news",
  "/contact-us": "/contact",
  "/cart": "/shop",
  "/checkout": "/shop",
  "/sitemap_index.xml": "/sitemap.xml",
  "/wp-sitemap.xml": "/sitemap.xml",
};

/** Longer prefixes first so /product-category is not treated as /product. */
const PREFIX_REDIRECTS: ReadonlyArray<readonly [string, string]> = [
  ["/product-category", "/shop"],
  ["/product-tag", "/shop"],
  ["/product", "/shop"],
  ["/my-account", "/shop"],
  ["/about-us", "/about"],
  ["/contact-us", "/contact"],
  ["/blog-2", "/news"],
  ["/blog", "/news"],
  ["/category", "/news"],
  ["/tag", "/news"],
  ["/author", "/news"],
  ["/comments", "/news"],
];

const GONE_EXACT = new Set([
  "/interior-design-news",
  "/20-home-design-trends-for-2020",
  "/lax-awards-winners-announced",
  "/wp-login.php",
  "/xmlrpc.php",
  "/wp-cron.php",
  "/wp-signup.php",
  "/wp-trackback.php",
]);

function stripTrailingSlashes(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    const stripped = pathname.replace(/\/+$/, "");
    return stripped === "" ? "/" : stripped;
  }
  return pathname;
}

function hasPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isSitemapAlias(pathname: string): boolean {
  if (pathname === "/sitemap.xml") return false;
  if (pathname === "/sitemap_index.xml" || pathname === "/wp-sitemap.xml") return true;
  if (pathname.startsWith("/wp-sitemap-")) return true;
  return pathname.endsWith("-sitemap.xml");
}

function isFeedPath(pathname: string): boolean {
  return pathname.split("/").includes("feed");
}

function isGonePath(pathname: string): boolean {
  if (GONE_EXACT.has(pathname)) return true;
  if (hasPrefix(pathname, "/wp-admin")) return true;
  if (hasPrefix(pathname, "/wp-content")) return true;
  if (hasPrefix(pathname, "/wp-includes")) return true;
  if (hasPrefix(pathname, "/wp-json")) return true;
  return false;
}

function redirectTarget(pathname: string): string | null {
  const exact = REDIRECTS[pathname];
  if (exact) return exact;
  if (isSitemapAlias(pathname)) return "/sitemap.xml";
  // Old events calendar, including /events/month/ and /events/list/.
  if (pathname === "/events" || pathname.startsWith("/events/")) return "/";
  // WooCommerce shop pagination and other subpaths. /shop itself is live.
  if (pathname.startsWith("/shop/")) return "/shop";
  for (const [prefix, target] of PREFIX_REDIRECTS) {
    if (hasPrefix(pathname, prefix)) return target;
  }
  if (isFeedPath(pathname)) return "/news";
  return null;
}

export function decideLegacyUrl(
  pathname: string,
  searchParams: { has(name: string): boolean },
): LegacyDecision {
  const bare = stripTrailingSlashes(pathname);
  const key = bare.toLowerCase();

  // WordPress search URLs (/?s=query). The homepage itself is unchanged.
  if (key === "/" && searchParams.has("s")) {
    return { action: "gone" };
  }

  if (!LIVE_EXACT.has(key) && isGonePath(key)) {
    return { action: "gone" };
  }

  if (!LIVE_EXACT.has(key)) {
    const target = redirectTarget(key);
    if (target) return { action: "redirect", pathname: target, status: 301 };
  }

  if (bare !== pathname) {
    return { action: "redirect", pathname: bare, status: 308 };
  }

  return { action: "next" };
}

/** First host in a Host or X-Forwarded-Host header, without the port. */
export function hostnameOf(value: string | null | undefined): string {
  if (!value) return "";
  return value.split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();
}

export function collectHosts(values: Array<string | null | undefined>): string[] {
  const hosts: string[] = [];
  for (const value of values) {
    const host = hostnameOf(value);
    if (host && !hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

/**
 * True when this response must send the browser to the https apex.
 * Only the www host. The apex, localhost, and SiteGround's temporary
 * domain stay put. Scheme is not consulted: Next fills in
 * X-Forwarded-Proto from the Node socket, which is plain HTTP behind
 * SiteGround's TLS terminator, so an http check would loop.
 */
export function shouldRedirectToApex(hosts: readonly string[]): boolean {
  return hosts.includes(WWW_HOST);
}
