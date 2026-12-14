import { describe, it, expect } from "vitest";
import { isLocalHost, resolvePublicOrigin, sanitizeNextPath } from "@/lib/origin";

function makeRequest(url: string, headers: Record<string, string> = {}) {
  const map = new Map(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    url,
    headers: {
      get: (name: string) => map.get(name.toLowerCase()) ?? null,
    },
  };
}

describe("Public Origin Resolution for Reverse-Proxy Redirects (D-01)", () => {
  it("prefers explicit non-local NEXT_PUBLIC_APP_URL over internal localhost request.url", () => {
    const req = makeRequest("http://127.0.0.1:3050/admin", {
      host: "localhost:3050",
    });
    expect(resolvePublicOrigin(req, "https://wsms.mohamed-khairy.tech")).toBe(
      "https://wsms.mohamed-khairy.tech"
    );
  });

  it("ignores spoofed Host headers when production NEXT_PUBLIC_APP_URL is configured", () => {
    const req = makeRequest("http://127.0.0.1:3050/portal", {
      host: "evil.example.com",
      "x-forwarded-host": "evil.example.com",
      "x-forwarded-proto": "https",
    });
    expect(resolvePublicOrigin(req, "https://wsms.mohamed-khairy.tech")).toBe(
      "https://wsms.mohamed-khairy.tech"
    );
  });

  it("uses X-Forwarded-Host and X-Forwarded-Proto when NEXT_PUBLIC_APP_URL is unset or localhost", () => {
    const req = makeRequest("http://127.0.0.1:3050/portal", {
      "x-forwarded-host": "wsms.mohamed-khairy.tech",
      "x-forwarded-proto": "https",
    });
    expect(resolvePublicOrigin(req, "")).toBe("https://wsms.mohamed-khairy.tech");
    expect(resolvePublicOrigin(req, "http://localhost:3000")).toBe(
      "https://wsms.mohamed-khairy.tech"
    );
  });

  it("falls back to Host + X-Forwarded-Proto when X-Forwarded-Host is missing (legacy Nginx)", () => {
    const req = makeRequest("http://127.0.0.1:3050/login", {
      host: "wsms.mohamed-khairy.tech",
      "x-forwarded-proto": "https",
    });
    expect(resolvePublicOrigin(req, undefined)).toBe(
      "https://wsms.mohamed-khairy.tech"
    );
  });

  it("preserves local development host and port", () => {
    const req = makeRequest("http://localhost:3000/admin", {
      host: "localhost:3000",
    });
    expect(resolvePublicOrigin(req, "http://localhost:3000")).toBe(
      "http://localhost:3000"
    );
  });

  it("rejects malformed host headers safely", () => {
    const req = makeRequest("http://127.0.0.1:3050/admin", {
      "x-forwarded-host": "evil.com/phish",
      host: "bad@host",
    });
    expect(resolvePublicOrigin(req, undefined)).toBe("http://127.0.0.1:3050");
  });

  it("correctly classifies local hostnames", () => {
    expect(isLocalHost("localhost:3050")).toBe(true);
    expect(isLocalHost("127.0.0.1:3050")).toBe(true);
    expect(isLocalHost("[::1]:3000")).toBe(true);
    expect(isLocalHost("wsms.mohamed-khairy.tech")).toBe(false);
  });
});

describe("Safe Post-Login Redirect Path Sanitization", () => {
  it("allows internal relative paths", () => {
    expect(sanitizeNextPath("/portal")).toBe("/portal");
    expect(sanitizeNextPath("/admin/sessions")).toBe("/admin/sessions");
    expect(sanitizeNextPath("/scan/QR-T02")).toBe("/scan/QR-T02");
  });

  it("blocks open redirect attempts", () => {
    expect(sanitizeNextPath("//evil.com")).toBeNull();
    expect(sanitizeNextPath("https://evil.com")).toBeNull();
    expect(sanitizeNextPath("/\\evil.com")).toBeNull();
    expect(sanitizeNextPath("")).toBeNull();
    expect(sanitizeNextPath(null)).toBeNull();
  });
});
