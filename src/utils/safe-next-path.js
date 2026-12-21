const LOCAL_ORIGIN = "http://local.unqx";

/** Returns `value` only if it is a path on this site, so that a redirect to it cannot leave the site. */
function normalizeSafeNextPath(value, fallback = "/profile") {
  const raw = String(value || "").trim();
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return fallback;
  }

  try {
    const parsed = new URL(raw, LOCAL_ORIGIN);
    // "/..//host" and "/.//host" resolve to a "//host" path, which browsers read as another site.
    if (parsed.origin !== LOCAL_ORIGIN || !parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

module.exports = { normalizeSafeNextPath };
