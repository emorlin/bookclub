import { createContext, useCallback, useEffect, useRef, useState } from "react";
import { getAllBooks } from "../api/contentful/booksRead";
import loadingStatus from "../utils/loadingStatus";

// eslint-disable-next-line react-refresh/only-export-components
export const BooksContext = createContext(null);

/**
 * Hämtar alla böcker från Contentful vid mount och exponerar
 * { books, status, reloadBooks }. `reloadBooks` används efter att en bok
 * skapats/uppdaterats så att listan visar ändringen utan omladdning.
 */
export function BooksProvider({ children }) {
    const [books, setBooks] = useState([]);
    const [status, setStatus] = useState(loadingStatus.isLoading);
    const requestId = useRef(0);

    const loadBooks = useCallback(async ({ silent = false } = {}) => {
        const id = ++requestId.current;
        if (!silent) setStatus(loadingStatus.isLoading);

        try {
            const data = await getAllBooks();
            if (id !== requestId.current) return; // ett nyare anrop har startat
            setBooks(data);
            setStatus(loadingStatus.loaded);
        } catch (e) {
            if (id !== requestId.current) return;
            console.error("Kunde inte läsa in böcker:", e);
            // Vid tyst omladdning behåller vi den lista vi redan har.
            if (!silent) setStatus(loadingStatus.error);
        }
    }, []);

    useEffect(() => {
        loadBooks();
        return () => {
            // Avsiktligt: öka räknaren så att svar som kommer efter unmount ignoreras.
            // eslint-disable-next-line react-hooks/exhaustive-deps
            requestId.current++;
        };
    }, [loadBooks]);

    const reloadBooks = useCallback(() => loadBooks({ silent: true }), [loadBooks]);

    return <BooksContext.Provider value={{ books, status, reloadBooks }}>{children}</BooksContext.Provider>;
}
