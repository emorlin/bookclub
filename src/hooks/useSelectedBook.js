// src/hooks/useSelectedBook.js
import { useMemo } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useBooks } from "./useBooks";
import loadingStatus from "../utils/loadingStatus";

/**
 * Returnerar { book, status } för boken i URL:en (/book/:isbn).
 * Den aktuella listan från BooksContext har företräde, så att uppdaterad
 * data syns direkt. `location.state.book` (skickas med från listan) används
 * bara som snabb förhandsvisning medan listan laddas.
 */
export function useSelectedBook() {
    const { books, status } = useBooks();
    const location = useLocation();
    const { isbn: isbnParam } = useParams();

    return useMemo(() => {
        const fromList = books.find((b) => String(b.fields.isbn) === String(isbnParam));
        if (fromList) return { book: fromList, status: "found" };

        const fromState = location.state?.book;
        if (status !== loadingStatus.loaded && fromState && String(fromState.fields?.isbn) === String(isbnParam)) {
            return { book: fromState, status: "found" };
        }

        if (status === loadingStatus.isLoading) return { book: null, status: "loading" };
        if (status === loadingStatus.error) return { book: null, status: "error" };
        return { book: null, status: "notFound" };
    }, [books, status, location.state, isbnParam]);
}
