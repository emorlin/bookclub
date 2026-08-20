// src/hooks/useBookStats.js
import { useMemo } from "react";
import { useBooks } from "./useBooks";
import {
    getAllHighestRatedBooks,
    getAllLowestRatedBooks,
    getLongestBook,
    getShortestBook,
    getAverageRating,
} from "../utils/bookstats/ratings";
import { getAuthorsCountriesCount } from "../utils/bookstats/authors";
import { getPerUserAverages, getPerUserAveragesRecieved, getPagesPerUser, getRatingMatrix } from "../utils/bookstats/readers";

export function useBookStats() {
    const { books } = useBooks();

    // Böcker som inte lästs klart (DNF) ska aldrig räknas med i statistiken.
    const nonDnfBooks = useMemo(() => (books ?? []).filter((b) => !b.fields?.dnf), [books]);

    // Alla beräkningar kapslade i useMemo för optimering
    const topRatedBooks = useMemo(() => getAllHighestRatedBooks(nonDnfBooks), [nonDnfBooks]);
    const lowestRatedBooks = useMemo(() => getAllLowestRatedBooks(nonDnfBooks), [nonDnfBooks]);
    const longestBook = useMemo(() => getLongestBook(nonDnfBooks), [nonDnfBooks]);
    const shortestBook = useMemo(() => getShortestBook(nonDnfBooks), [nonDnfBooks]);

    const averageRatingPerReader = useMemo(() => getPerUserAverages(nonDnfBooks), [nonDnfBooks]);
    const perUserAveragesRecieved = useMemo(() => getPerUserAveragesRecieved(nonDnfBooks), [nonDnfBooks]);
    const perUserAveragesRecievedExcludeSelf = useMemo(
        () => getPerUserAveragesRecieved(nonDnfBooks, true),
        [nonDnfBooks]
    );

    const countries = useMemo(() => getAuthorsCountriesCount(nonDnfBooks), [nonDnfBooks]);
    const pagesPerUser = useMemo(() => getPagesPerUser(nonDnfBooks), [nonDnfBooks]);
    const ratingMatrix = useMemo(() => getRatingMatrix(nonDnfBooks), [nonDnfBooks]);

    // Helper-funktion för sortering
    const averageRatingPerReaderSorted = (key) =>
        Object.entries(averageRatingPerReader).sort(([, a], [, b]) => {
            const valA = a[key] ?? -Infinity;
            const valB = b[key] ?? -Infinity;
            return valB - valA;
        });

    return {
        books: nonDnfBooks,
        topRatedBooks,
        lowestRatedBooks,
        longestBook,
        shortestBook,
        averageRatingPerReader,
        perUserAveragesRecieved,
        perUserAveragesRecievedExcludeSelf,
        countries,
        pagesPerUser,
        ratingMatrix,
        averageRatingPerReaderSorted,
        getAverageRating,
    };
}
