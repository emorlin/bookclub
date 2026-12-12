// Genererar app-ikoner (PWA, Android, iOS) från public/logo.svg.
// Körs med: npm run generate-icons  (resultatet läggs i public/ och committas)
import { defineConfig, minimal2023Preset } from "@vite-pwa/assets-generator/config";

const background = "#f8f4ef"; // --color-paper-100

export default defineConfig({
    headLinkOptions: { preset: "2023" },
    preset: {
        ...minimal2023Preset,
        maskable: { ...minimal2023Preset.maskable, resizeOptions: { background } },
        apple: { ...minimal2023Preset.apple, resizeOptions: { background } },
    },
    images: ["public/logo.svg"],
});
