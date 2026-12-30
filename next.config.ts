import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const connectOrigins = [
  "'self'",
  "https://*.supabase.co",
  "wss://*.supabase.co",
  "https://accounts.google.com",
];
if (supabaseUrl?.startsWith("https://")) {
  try {
    const parsed = new URL(supabaseUrl);
    if (!parsed.hostname.endsWith(".supabase.co")) {
      connectOrigins.push(parsed.origin, `wss://${parsed.host}`);
    }
  } catch {
    // Ignore malformed env var; auth clients fail closed separately.
  }
}
if (isDev) {
  connectOrigins.push("ws:", "http://localhost:*", "http://127.0.0.1:*");
}

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: https:",
  `connect-src ${connectOrigins.join(" ")}`,
  "worker-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  transpilePackages: ["three"],
  turbopack: {
    root: __dirname,
  },
  // Disable source maps in production — reduces bundle exposure
  productionBrowserSourceMaps: false,
  // Compiler options: strip console.log in production
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
