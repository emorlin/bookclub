import { client } from "./client";

// Contentful returnerar max 100 poster per anrop som standard (max 1000).
// Hämta sida för sida tills alla böcker är inlästa.
const PAGE_SIZE = 1000;

export const getAllBooks = async () => {
    const items = [];
    let skip = 0;
    let total = Infinity;

    while (skip < total) {
        const response = await client.getEntries({ content_type: "book", limit: PAGE_SIZE, skip });
        items.push(...response.items);
        total = response.total;
        skip += response.items.length;
        if (response.items.length === 0) break;
    }

    return items;
};
