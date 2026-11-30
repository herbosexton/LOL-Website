export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function absoluteUrl(path = "/") {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  );
  if (!path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}

const CANONICAL_APEX = "https://loldispensary.com";

/**
 * Self-referencing URL for indexable pages, the sitemap, and robots.
 * The public dispensary host always canonicalizes to the https apex, even
 * when NEXT_PUBLIC_SITE_URL still says www or http. Other hosts, including
 * local dev, keep their configured origin. Structured data keeps absoluteUrl.
 */
export function canonicalUrl(path = "/"): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim();
  let origin = configured.replace(/\/$/, "");
  try {
    const parsed = new URL(configured.includes("://") ? configured : `https://${configured}`);
    const host = parsed.hostname.toLowerCase();
    if (host === "loldispensary.com" || host === "www.loldispensary.com") {
      origin = CANONICAL_APEX;
    } else {
      origin = parsed.origin;
    }
  } catch {
    origin = configured.replace(/\/$/, "");
  }

  const withSlash = path.startsWith("/") ? path : `/${path}`;
  const bare = withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : "/";
  if (bare === "/") return origin;
  return `${origin}${bare}`;
}

export function externalRel(href: string) {
  if (href.startsWith("http")) {
    return { target: "_blank" as const, rel: "noopener noreferrer" };
  }
  return {};
}
