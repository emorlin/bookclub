// api/goodreads/cover.js
import { config as loadEnv } from "dotenv";
import { getCache } from "@vercel/functions";

if (!process.env.VERCEL) {
    loadEnv({ path: ".env.local" });
}

const CACHE_TTL_SECONDS = 5 * 60;
const CACHE_KEY = "goodreads-covers-by-isbn";
const FEED_FETCH_TIMEOUT_MS = 10_000;
const MAX_ISBN_LENGTH = 20;
const MAX_ISBNS_PER_REQUEST = 200;

// Endast siffror och ett avslutande "X" (giltigt kontrolltecken i isbn-10)
// accepteras. Allt annat (t.ex. "__proto__", extremt långa strängar) kastas
// bort direkt istället för att användas som lookup-nyckel.
const ISBN_PATTERN = /^\d{1,13}[Xx]?$/;

function normalizeIsbn(v) {
    if (!v) return "";
    const cleaned = String(v).trim().replace(/[-\s]/g, "").slice(0, MAX_ISBN_LENGTH);
    return ISBN_PATTERN.test(cleaned) ? cleaned : "";
}

function extractTag(xml, tag) {
    const match = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?</${tag}>`, "s").exec(xml);
    return match ? match[1].trim() : "";
}

// Goodreads RSS-flöden exponerar bara isbn-10 (<isbn>), inte isbn-13 (<isbn13>
// saknas ofta helt). Böcker i Contentful kan ha antingen format sparat, så vi
// härleder isbn-13 för att matcha oavsett vilket format som söks på.
function isbn10ToIsbn13(isbn10) {
    if (!/^\d{9}[\dXx]$/.test(isbn10)) return null;

    const digits = isbn10.slice(0, 9).split("").map(Number);
    const withPrefix = [9, 7, 8, ...digits];
    const checksum = withPrefix.reduce((sum, digit, i) => sum + digit * (i % 2 === 0 ? 1 : 3), 0);
    const checkDigit = (10 - (checksum % 10)) % 10;

    return withPrefix.join("") + checkDigit;
}

// Map istället för ett vanligt objekt, så uppslag aldrig kan träffa
// Object.prototype-egenskaper (t.ex. "constructor", "__proto__").
function extractCoversFromFeed(xml) {
    const coversByIsbn = new Map();
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let itemMatch;

    while ((itemMatch = itemRegex.exec(xml))) {
        const item = itemMatch[1];
        const imageUrl = extractTag(item, "book_large_image_url") || extractTag(item, "book_image_url");
        if (!imageUrl) continue;

        const isbn10 = normalizeIsbn(extractTag(item, "isbn"));
        const isbn13 = normalizeIsbn(extractTag(item, "isbn13")) || (isbn10 ? isbn10ToIsbn13(isbn10) : null);

        if (isbn10) coversByIsbn.set(isbn10, imageUrl);
        if (isbn13) coversByIsbn.set(isbn13, imageUrl);
    }

    return coversByIsbn;
}

async function fetchFeedXml(feedUrl) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FEED_FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(feedUrl, { signal: controller.signal });
        if (!response.ok) throw new Error(`Goodreads RSS request failed: ${response.status}`);
        return await response.text();
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error(`Goodreads RSS request timed out after ${FEED_FETCH_TIMEOUT_MS}ms`);
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

async function getCoversByIsbn() {
    const cache = getCache();
    const cached = await cache.get(CACHE_KEY);
    if (cached) return new Map(Object.entries(cached));

    const feedUrl = process.env.GOODREADS_RSS_URL;
    if (!feedUrl) throw new Error("GOODREADS_RSS_URL is not configured.");

    const xml = await fetchFeedXml(feedUrl);
    const coversByIsbn = extractCoversFromFeed(xml);

    // Cachen kräver ett JSON-serialiserbart värde, så vi lagrar som vanligt
    // objekt och bygger om till en Map varje gång vi läser tillbaka den.
    await cache.set(CACHE_KEY, Object.fromEntries(coversByIsbn), {
        ttl: CACHE_TTL_SECONDS,
        tags: ["goodreads-covers"],
    });

    return coversByIsbn;
}

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method Not Allowed. Use GET." });
    }

    // Batch-läge: ?isbns=A,B,C -> { covers: { A: url|null, ... } }
    // Används av BookList så att en sidvisning med flera saknade omslag bara
    // gör ett enda anrop, istället för ett per rad.
    if (req.query?.isbns) {
        const isbns = String(req.query.isbns)
            .slice(0, 5000)
            .split(",")
            .slice(0, MAX_ISBNS_PER_REQUEST)
            .map(normalizeIsbn)
            .filter(Boolean);

        if (isbns.length === 0) {
            return res.status(400).json({ error: "Query parameter 'isbns' must contain at least one valid ISBN." });
        }

        try {
            const coversByIsbn = await getCoversByIsbn();
            const covers = Object.fromEntries(isbns.map((isbn) => [isbn, coversByIsbn.get(isbn) ?? null]));
            return res.status(200).json({ covers });
        } catch (error) {
            console.error("Goodreads cover proxy error:", error);
            return res.status(500).json({ error: "Internal Server Error", message: error.message });
        }
    }

    const isbn = normalizeIsbn(req.query?.isbn);
    if (!isbn) {
        return res.status(400).json({ error: "Query parameter 'isbn' or 'isbns' is required and must be a valid ISBN." });
    }

    try {
        const coversByIsbn = await getCoversByIsbn();
        return res.status(200).json({ coverUrl: coversByIsbn.get(isbn) ?? null });
    } catch (error) {
        console.error("Goodreads cover proxy error:", error);
        return res.status(500).json({ error: "Internal Server Error", message: error.message });
    }
}
