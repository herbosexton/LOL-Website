import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  APEX_ORIGIN,
  collectHosts,
  decideLegacyUrl,
  shouldRedirectToApex,
} from "./lib/legacy-urls";

const GONE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Gone</title>
</head>
<body>
<p>This page has been removed.</p>
</body>
</html>`;

function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

function redirectLocation(
  request: NextRequest,
  pathname: string,
  forceApex: boolean,
): URL {
  // Same-host redirects use the incoming URL so a SiteGround preview domain
  // stays on that domain. www requests jump to the https apex in this same
  // response.
  const url = forceApex ? new URL(APEX_ORIGIN) : new URL(request.url);
  url.pathname = pathname;
  url.search = "";
  request.nextUrl.searchParams.forEach((value, key) => {
    // Drop the old WordPress search param so a redirect cannot land on /?s=.
    if (key === "s") return;
    url.searchParams.append(key, value);
  });
  url.hash = "";
  return url;
}

/**
 * Runs on the Node server (`next start` on SiteGround). Apache `.htaccess`
 * is not on the request path. `redirects()` in next.config runs before this
 * file, so host and legacy path decisions live here together.
 *
 * www.loldispensary.com 301s to https://loldispensary.com with the canonical
 * path. Legacy WordPress paths 301 to the closest current page. A live page
 * with a trailing slash still 308s to the slash-free path. Theme-demo and
 * WordPress system URLs return 410.
 */
export function proxy(request: NextRequest) {
  const decision = decideLegacyUrl(
    request.nextUrl.pathname,
    request.nextUrl.searchParams,
  );

  if (decision.action === "gone") {
    return new NextResponse(GONE_HTML, {
      status: 410,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  const hosts = collectHosts([
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
    request.nextUrl.host,
  ]);
  const forceApex = shouldRedirectToApex(hosts);

  if (decision.action === "next" && !forceApex) {
    return NextResponse.next();
  }

  const pathname =
    decision.action === "redirect" ? decision.pathname : request.nextUrl.pathname;
  // API posts must keep their method. 301 would turn a POST into a GET.
  // Pages and the sitemap use 301 whenever the host or a legacy path changes.
  const status: 301 | 308 =
    forceApex && isApiPath(request.nextUrl.pathname)
      ? 308
      : forceApex
        ? 301
        : decision.action === "redirect"
          ? decision.status
          : 301;

  const response = NextResponse.redirect(
    redirectLocation(request, pathname, forceApex),
    status,
  );
  if (status === 301) {
    response.headers.set("Cache-Control", "public, max-age=86400");
    if (forceApex) response.headers.set("Vary", "Host");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|images/|video/|favicon.ico).*)",
  ],
};
