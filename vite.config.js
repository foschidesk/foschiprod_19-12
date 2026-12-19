import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const DEFAULT_SITE_URL = "https://foschidesk.com";
const SITEMAP_ROUTES = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/blog", changefreq: "weekly", priority: "0.9" },
  { path: "/servicios", changefreq: "monthly", priority: "0.8" },
  { path: "/demo-ia", changefreq: "monthly", priority: "0.8" },
  { path: "/planes", changefreq: "monthly", priority: "0.8" },
  { path: "/nosotros", changefreq: "monthly", priority: "0.7" },
  { path: "/contacto", changefreq: "monthly", priority: "0.7" },
  { path: "/blog?post=chatbot-ia-aumentar-ventas", changefreq: "monthly", priority: "0.7" },
  { path: "/blog?post=5-automatizaciones-pequeno-negocio", changefreq: "monthly", priority: "0.7" },
  { path: "/blog?post=por-que-web-profesional", changefreq: "monthly", priority: "0.7" },
  { path: "/blog?post=guia-practica-prompts-empresarios", changefreq: "monthly", priority: "0.7" },
];

function normalizeOrigin(raw, fallback = "") {
  const clean = (raw || "").trim().replace(/\/+$/, "");
  if (!clean) return fallback;
  try {
    const withProto = clean.includes("://") ? clean : `https://${clean}`;
    const parsed = new URL(withProto);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Ignore invalid URL env values
  }
  return fallback;
}

function resolveSiteUrl(env) {
  return (
    normalizeOrigin(env.VITE_SITE_URL) ||
    normalizeOrigin(env.SITE_URL) ||
    normalizeOrigin(env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOrigin(env.VERCEL_URL) ||
    DEFAULT_SITE_URL
  );
}

function createRobotsTxt(siteUrl) {
  return [
    "User-agent: *",
    "Allow: /",
    "Allow: /blog",
    "Disallow: /dashboard",
    "Disallow: /login",
    "Disallow: /portal/",
    "Disallow: /admin",
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    "",
  ].join("\n");
}

function createSitemapXml(siteUrl) {
  const urls = SITEMAP_ROUTES.map(
    (entry) => `  <url>
    <loc>${siteUrl}${entry.path}</loc>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function createRssXml(siteUrl) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>FoschiDesk_ — Blog de Tecnología, IA y Automatización</title>",
    `    <link>${siteUrl}/blog</link>`,
    "    <description>Artículos prácticos sobre inteligencia artificial, automatización, desarrollo web y crecimiento digital.</description>",
    "    <language>es</language>",
    `    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml" />`,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

function siteSeoPlugin(siteUrl, contactEmail) {
  return {
    name: "foschidesk-site-seo",
    transformIndexHtml(html) {
      return html
        .replaceAll("__SITE_URL__", siteUrl)
        .replaceAll("__CONTACT_EMAIL__", contactEmail);
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: createRobotsTxt(siteUrl),
      });
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: createSitemapXml(siteUrl),
      });
      this.emitFile({
        type: "asset",
        fileName: "rss.xml",
        source: createRssXml(siteUrl),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const siteUrl = resolveSiteUrl(env);
  const contactEmail = (env.VITE_CONTACT_EMAIL || "hola@foschidesk.com").trim();

  return {
    plugins: [
      siteSeoPlugin(siteUrl, contactEmail),
      react(),
      tailwindcss(),
      VitePWA({
      registerType: "autoUpdate",
      manifest: false,
      includeAssets: [
        "favicon.svg",
        "icon.svg",
        "icon-dark.svg",
        "apple-touch-icon.png",
        "pwa-192x192.png",
        "pwa-512x512.png",
        "pwa-maskable-512x512.png",
      ],
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,jpg,webp,woff,woff2,json}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/(sitemap|rss)\.xml$/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.destination === "image" &&
              url.origin === self.location.origin,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "foschidesk-images-v1",
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    hmr: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("vite/preload-helper") || id.includes("commonjsHelpers")) {
            return "vendor-react";
          }
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/node_modules/react-router-dom/") ||
            id.includes("/node_modules/@remix-run/") ||
            id.includes("/node_modules/scheduler/")
          ) {
            return "vendor-react";
          }
          if (id.includes("/node_modules/framer-motion/")) {
            return "vendor-motion";
          }
          if (id.includes("/node_modules/lucide-react/")) {
            return "vendor-icons";
          }
          if (id.includes("/node_modules/@supabase/supabase-js/")) {
            return "vendor-backend";
          }
        },
      },
    },
  },
  };
});
