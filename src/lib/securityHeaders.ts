// The Clerk key contains the domain that serves Clerk's script and API.
function getClerkOrigin(): string {
  const encoded = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.split("_")[2];
  const domain = Buffer.from(encoded ?? "", "base64").toString();
  return /^[\w.-]+\$$/.test(domain) ? `https://${domain.slice(0, -1)}` : "";
}

// Pages are prerendered, so inline scripts cannot carry a per-request nonce and need 'unsafe-inline'.
function buildContentSecurityPolicy(): string {
  const clerk = getClerkOrigin();
  const convex = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  const botChecks = [
    "https://challenges.cloudflare.com",
    "https://*.protect.clerk.com",
  ];
  const devOnly = process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "";

  return Object.entries({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", devOnly, clerk, ...botChecks],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "https://img.clerk.com"],
    "connect-src": [
      "'self'",
      clerk,
      "https://*.protect.clerk.com:*",
      convex,
      convex.replace(/^http/, "ws"),
    ],
    "frame-src": botChecks,
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  })
    .map(([name, values]) => [name, ...values.filter(Boolean)].join(" "))
    .join("; ");
}

export function getSecurityHeaders() {
  return [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy() },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
  ];
}
