// src/api/goodreadsCover.js
export const getGoodreadsCover = async (isbn) => {
    if (!isbn) return null;

    try {
        const res = await fetch(`/api/goodreads/cover?isbn=${encodeURIComponent(isbn)}`);
        if (!res.ok) return null;

        const data = await res.json();
        return data?.coverUrl ?? null;
    } catch (error) {
        console.error("Goodreads cover lookup failed:", error);
        return null;
    }
};

export const getGoodreadsCovers = async (isbns) => {
    const list = (isbns ?? []).filter(Boolean).map(String);
    if (list.length === 0) return {};

    try {
        const res = await fetch(`/api/goodreads/cover?isbns=${encodeURIComponent(list.join(","))}`);
        if (!res.ok) return {};

        const data = await res.json();
        return data?.covers ?? {};
    } catch (error) {
        console.error("Goodreads cover batch lookup failed:", error);
        return {};
    }
};
