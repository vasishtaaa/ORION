import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./reveal.css";
import { OrionMotion } from "@/components/layout/OrionMotion";
import { GlassPointer } from "@/components/layout/GlassPointer";
import { ToastProvider } from "@/components/ui/Toast";

/* ── Optimised font loading — no render-blocking @import ─────────────────── */

const prefix = process.env.NEXT_PUBLIC_BASE_PATH || "";
const SITE_URL = prefix
  ? "https://vasishtaaa.github.io" + prefix
  : "https://orion-three-beta.vercel.app";
const SITE_NAME = "ORION Financial Intelligence";
const SITE_DESCRIPTION =
  "Study dated BSE market data, compare daily price history and practise paper trading. No real orders.";

/* ── Root metadata — applies to all pages unless overridden ──────────────── */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ORION — Market Analysis & Paper Trading",
    template: "%s — ORION",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "ORION Financial Intelligence" }],
  generator: "Next.js",
  keywords: ["BSE", "stock screener", "paper trading", "Indian equities"],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "ORION — Market Analysis & Paper Trading",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: `${SITE_URL}/og-image.svg`,
        width: 1200,
        height: 630,
        alt: "ORION Financial Intelligence Platform — Market Telemetry Dashboard",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ORION — Market Analysis & Paper Trading",
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/og-image.svg`],
  },
  alternates: {
    canonical: SITE_URL,
  },
  manifest: prefix + "/manifest.json",
  icons: {
    icon: [
      { url: prefix + "/favicon.ico", sizes: "any" },
      { url: prefix + "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: prefix + "/icon.svg" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#080b11",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

/* ── JSON-LD — WebSite + Organization (root-level, every page) ───────────── */
const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon.svg`,
  description: SITE_DESCRIPTION,
  sameAs: [],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark">
      <head>
        <noscript>
          <style>{".orion-boot{display:none!important}"}</style>
        </noscript>
        {/* JSON-LD structured data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationSchema),
          }}
        />
      </head>
      <body className="w-full min-h-screen text-[var(--ink)] flex flex-col overflow-x-hidden antialiased orion-body">
        {/* Skip to main content — accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[var(--accent)] focus:text-[var(--on-accent)] focus:font-bold focus:text-sm"
        >
          Skip to main content
        </a>
        <ToastProvider>
          <GlassPointer />
          <OrionMotion />

          <div className="orion-shell relative z-10 w-full flex flex-col">
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
