// api/_lib/hardcover.js
// Delad Hardcover-logik för proxyn (api/hardcover/hardcover.js) och skript.
// Mappar som börjar med "_" blir inte egna Vercel-funktioner.

const ENDPOINT = "https://api.hardcover.app/v1/graphql";

const EDITION_BY_ISBN_QUERY = `
  query EditionByIsbn($isbn: String!) {
    editions(
      where: {
        _or: [
          { isbn_13: { _eq: $isbn } }
          { isbn_10: { _eq: $isbn } }
        ]
      }
    ) {
      id
      title
      isbn_13
      isbn_10
      pages
      release_date
      physical_format
      language { language }
      reading_format { format }
      publisher { name }
      image { url }
      book {
        id
        title
        rating
        image { url }
        contributions { author { name } }
        cached_tags
      }
    }
  }
`;

const SEARCH_QUERY = `
  query Search($q: String!, $perPage: Int!) {
    search(query: $q, query_type: "Book", per_page: $perPage) {
      results
    }
  }
`;

export class HardcoverError extends Error {}

export function normalizeIsbn(v) {
    if (!v) return "";
    const cleaned = String(v).trim().replace(/[-\s]/g, "");
    return /^(\d{9}[\dXx]|\d{13})$/.test(cleaned) ? cleaned.toUpperCase() : "";
}

async function gql(token, query, variables) {
    if (!token) throw new HardcoverError("HARDCOVER_TOKEN is not configured.");

    const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
    });
    const data = await response.json().catch(() => null);

    if (!response.ok || data?.errors) {
        throw new HardcoverError(`Hardcover API error ${response.status}: ${JSON.stringify(data?.errors ?? data)}`);
    }
    return data.data;
}

export async function fetchEditionsByIsbn(token, isbn) {
    const data = await gql(token, EDITION_BY_ISBN_QUERY, { isbn });
    return data?.editions ?? [];
}

async function search(token, q, perPage = 10) {
    const data = await gql(token, SEARCH_QUERY, { q, perPage });
    return (data?.search?.results?.hits ?? []).map((h) => h.document);
}

// "Kiese Laymon" -> "laymon"; "A Name, B Name" -> första författarens efternamn.
function surname(author) {
    const first = String(author ?? "").split(/,|&| och | and /)[0].trim();
    return fold(first.split(/\s+/).pop() ?? "");
}

function fold(s) {
    return String(s)
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .trim();
}

// Efternamnet måste finnas och förnamnets initial stämma ("T. I. Lowe" ~ "T.I. Lowe").
function hasAuthor(doc, author) {
    const last = surname(author);
    if (!last) return false;
    const firstInitial = fold(String(author).split(/,|&/)[0]).charAt(0);
    return (doc.author_names ?? []).some((name) => {
        const folded = fold(name);
        return folded.split(/[\s.]+/).includes(last) && folded.charAt(0) === firstInitial;
    });
}

function titleMatches(doc, title) {
    const t = fold(title);
    if (!t) return false;
    return [doc.title, ...(doc.alternative_titles ?? [])].some((x) => {
        const f = fold(x);
        return f === t || f.startsWith(t) || t.startsWith(f);
    });
}

/**
 * Tar fram omslagsförslag för en bok, bästa först:
 *   1. "isbn"       – exakt utgåva via ISBN
 *   2. "titel"      – sökträff med samma titel och författare
 *   3. "författare" – andra böcker av samma författare (t.ex. originalutgåvan
 *                     när vår utgåva är en översättning)
 * Returnerar [{ url, source, title, authors }], utan dubbletter.
 */
export async function findCoverCandidates(token, { isbn, title, author }, { max = 10 } = {}) {
    const candidates = [];
    const seen = new Set();
    const add = (url, source, bookTitle, authors) => {
        if (!url || seen.has(url) || candidates.length >= max) return;
        seen.add(url);
        candidates.push({ url, source, title: bookTitle ?? null, authors: authors ?? [] });
    };

    const normalizedIsbn = normalizeIsbn(isbn);
    if (normalizedIsbn) {
        const editions = await fetchEditionsByIsbn(token, normalizedIsbn);
        for (const e of editions) {
            const authors = (e.book?.contributions ?? []).map((c) => c?.author?.name).filter(Boolean);
            add(e.image?.url, "isbn", e.title ?? e.book?.title, authors);
            add(e.book?.image?.url, "isbn", e.book?.title ?? e.title, authors);
        }
    }

    if (title && author) {
        const hits = await search(token, `${title} ${author}`);
        for (const doc of hits) {
            if (hasAuthor(doc, author) && titleMatches(doc, title)) add(doc.image?.url, "titel", doc.title, doc.author_names);
        }
    }

    if (author) {
        const hits = await search(token, String(author).split(",")[0].trim(), 15);
        for (const doc of hits) {
            if (hasAuthor(doc, author)) add(doc.image?.url, "författare", doc.title, doc.author_names);
        }
    }

    return candidates;
}
