import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from "vite-plugin-pwa";

const PAPER = "#f8f4ef"; // --color-paper-100

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        VitePWA({
            // Ny version installeras i bakgrunden; UpdatePrompt frågar användaren innan den tas i bruk.
            registerType: "prompt",
            includeAssets: ["favicon.ico", "logo.svg", "apple-touch-icon-180x180.png", "*.webp"],
            manifest: {
                id: "/",
                name: "Bokklubben",
                short_name: "Bokklubben",
                description: "Erik, Tomas & Mathias bokklubb – lästa böcker, betyg och statistik sedan 2016.",
                lang: "sv",
                dir: "ltr",
                start_url: "/",
                scope: "/",
                display: "standalone",
                orientation: "any",
                background_color: PAPER,
                theme_color: PAPER,
                categories: ["books", "entertainment"],
                icons: [
                    { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
                    { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
                    { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
                    { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
                ],
                shortcuts: [
                    { name: "Statistik", url: "/statistik", icons: [{ src: "pwa-192x192.png", sizes: "192x192" }] },
                ],
            },
            workbox: {
                // Appens skal; de stora oanvända png-bilderna i public/ tas inte med.
                globPatterns: ["**/*.{js,css,html,svg,ico,webp}", "pwa-*.png", "maskable-*.png", "apple-touch-*.png"],
                navigateFallback: "/index.html",
                navigateFallbackDenylist: [/^\/api\//],
                cleanupOutdatedCaches: true,
                runtimeCaching: [
                    {
                        // Bokdata: nätet först, senast hämtade svar om man är offline.
                        urlPattern: ({ url }) => url.hostname === "cdn.contentful.com",
                        handler: "NetworkFirst",
                        options: {
                            cacheName: "contentful-data",
                            networkTimeoutSeconds: 5,
                            expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
                            cacheableResponse: { statuses: [200] },
                        },
                    },
                    {
                        // Omslag och andra bilder från externa servrar.
                        urlPattern: ({ request, sameOrigin }) => request.destination === "image" && !sameOrigin,
                        handler: "CacheFirst",
                        options: {
                            cacheName: "cover-images",
                            expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30, purgeOnQuotaError: true },
                            cacheableResponse: { statuses: [0, 200] },
                        },
                    },
                ],
            },
        }),
    ],
});
