import { useEffect, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { RefreshCw, WifiOff } from "lucide-react";
import { useBooks } from "../hooks/useBooks";

const UPDATE_CHECK_MS = 60 * 60 * 1000; // leta efter ny version varje timme
const RELOAD_BOOKS_AFTER_MS = 5 * 60 * 1000; // hämta om böckerna om appen legat i bakgrunden > 5 min

/**
 * App-beteende för installerad PWA:
 * - meddelar när en ny version finns och låter användaren uppdatera
 * - visar en rad när enheten är offline
 * - hämtar om boklistan när appen öppnas igen efter en stund
 */
export default function AppStatus() {
    const { reloadBooks } = useBooks();
    const online = useOnlineStatus();

    const {
        needRefresh: [needRefresh, setNeedRefresh],
        updateServiceWorker,
    } = useRegisterSW({
        onRegisteredSW(swUrl, registration) {
            if (!registration) return;
            setInterval(() => {
                if (navigator.onLine) registration.update().catch(() => {});
            }, UPDATE_CHECK_MS);
        },
    });

    // Hemskärmsappar startas sällan om från början; uppdatera data när de visas igen.
    const hiddenAt = useRef(null);
    useEffect(() => {
        const onVisibility = () => {
            if (document.visibilityState === "hidden") {
                hiddenAt.current = Date.now();
            } else if (hiddenAt.current && Date.now() - hiddenAt.current > RELOAD_BOOKS_AFTER_MS) {
                reloadBooks();
            }
        };
        document.addEventListener("visibilitychange", onVisibility);
        return () => document.removeEventListener("visibilitychange", onVisibility);
    }, [reloadBooks]);

    // När nätet kommer tillbaka: hämta färsk data.
    const wasOffline = useRef(!online);
    useEffect(() => {
        if (online && wasOffline.current) reloadBooks();
        wasOffline.current = !online;
    }, [online, reloadBooks]);

    return (
        <div
            className="fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}>
            <div aria-live="polite" className="contents">
                {!online && (
                    <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-ink-900 text-cream-100 dark:bg-cream-100 dark:text-night-900 px-4 py-2 text-sm shadow-lg">
                        <WifiOff size={15} aria-hidden="true" />
                        Du är offline – visar senast sparade data
                    </div>
                )}
            </div>
            {needRefresh && (
                <div
                    role="alertdialog"
                    aria-labelledby="update-title"
                    className="pointer-events-auto flex items-center gap-3 rounded-xl bg-white dark:bg-night-800 border border-paper-300 dark:border-night-700 px-4 py-3 text-sm text-ink-900 dark:text-cream-100 shadow-xl">
                    <span id="update-title">En ny version av Bokklubben finns.</span>
                    <button
                        type="button"
                        onClick={() => updateServiceWorker(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-ink-900 text-cream-100 dark:bg-amber-400 dark:text-night-900 px-3 py-1.5 font-medium cursor-pointer">
                        <RefreshCw size={14} aria-hidden="true" />
                        Uppdatera
                    </button>
                    <button
                        type="button"
                        onClick={() => setNeedRefresh(false)}
                        className="text-ink-700 dark:text-cream-300 underline cursor-pointer">
                        Senare
                    </button>
                </div>
            )}
        </div>
    );
}

function useOnlineStatus() {
    const [online, setOnline] = useState(() => navigator.onLine);
    useEffect(() => {
        const update = () => setOnline(navigator.onLine);
        window.addEventListener("online", update);
        window.addEventListener("offline", update);
        return () => {
            window.removeEventListener("online", update);
            window.removeEventListener("offline", update);
        };
    }, []);
    return online;
}
