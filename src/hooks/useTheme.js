import { useEffect, useState } from "react";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPreference() {
    const saved = localStorage.getItem("theme");
    return saved === "light" || saved === "dark" ? saved : "system";
}

export function useTheme() {
    // "light" | "dark" | "system" – "system" betyder att inget val är sparat.
    const [preference, setPreference] = useState(readPreference);
    const [systemIsDark, setSystemIsDark] = useState(() => window.matchMedia(DARK_QUERY).matches);

    const theme = preference === "system" ? (systemIsDark ? "dark" : "light") : preference;

    useEffect(() => {
        document.documentElement.classList.toggle("dark", theme === "dark");
        // Statusfältet (iOS/Android) ska ha samma färg som sidhuvudet.
        document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0d1b2a" : "#f8f4ef");

        if (preference === "system") {
            localStorage.removeItem("theme");
        } else {
            localStorage.setItem("theme", preference);
        }
    }, [theme, preference]);

    // Följ systemets tema live när inget eget val är gjort.
    useEffect(() => {
        const mq = window.matchMedia(DARK_QUERY);
        const handler = (e) => setSystemIsDark(e.matches);
        mq.addEventListener("change", handler);
        return () => mq.removeEventListener("change", handler);
    }, []);

    const setLight = () => setPreference("light");
    const setDark = () => setPreference("dark");
    const setSystem = () => setPreference("system");
    const toggleTheme = () => setPreference(theme === "dark" ? "light" : "dark");

    return { theme, preference, setLight, setDark, setSystem, toggleTheme };
}
