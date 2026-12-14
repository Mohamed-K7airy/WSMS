const VALID_HOST_REGEX =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i;

export interface RequestOriginInput {
  url: string;
  headers: {
    get(name: string): string | null;
  };
}

function firstHeaderValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",")[0]?.trim();
  return first || null;
}

export function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  const hostname = normalized.startsWith("[")
    ? normalized.slice(1, normalized.indexOf("]"))
    : normalized.replace(/:\d+$/, "");
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "0.0.0.0"
  );
}

function parseHttpOrigin(rawUrl: string | undefined): {
  origin: string;
  host: string;
} | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return { origin: parsed.origin, host: parsed.host };
  } catch {
    return null;
  }
}

/**
 * Resolves the public origin for server-side redirects behind reverse proxies (e.g., Nginx).
 * Prevents redirecting browsers to internal bind addresses such as http://127.0.0.1:3050 or localhost:3050.
 */
export function resolvePublicOrigin(
  request: RequestOriginInput,
  configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL
): string {
  const envOrigin = parseHttpOrigin(configuredAppUrl);

  // 1. Prefer an explicitly configured non-local public URL (guards against Host header spoofing in production)
  if (envOrigin && !isLocalHost(envOrigin.host)) {
    return envOrigin.origin;
  }

  const rawProto = firstHeaderValue(request.headers.get("x-forwarded-proto"))?.toLowerCase();
  const fallbackProto = request.url.startsWith("https://") ? "https" : "http";
  const proto = rawProto === "http" || rawProto === "https" ? rawProto : fallbackProto;

  // 2. Use X-Forwarded-Host when provided by the reverse proxy
  const forwardedHost = firstHeaderValue(request.headers.get("x-forwarded-host"));
  if (forwardedHost && VALID_HOST_REGEX.test(forwardedHost)) {
    return `${proto}://${forwardedHost}`;
  }

  // 3. Fall back to the standard Host header (already forwarded by Nginx)
  const hostHeader = firstHeaderValue(request.headers.get("host"));
  if (hostHeader && VALID_HOST_REGEX.test(hostHeader)) {
    return `${proto}://${hostHeader}`;
  }

  // 4. Fall back to a local NEXT_PUBLIC_APP_URL if present
  if (envOrigin) {
    return envOrigin.origin;
  }

  // 5. Final fallback to request.url origin
  return new URL(request.url).origin;
}

/**
 * Ensures post-login redirect targets remain strictly relative paths on the same origin.
 */
export function sanitizeNextPath(nextParam: string | null | undefined): string | null {
  if (!nextParam) return null;
  const trimmed = nextParam.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\t]/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}
