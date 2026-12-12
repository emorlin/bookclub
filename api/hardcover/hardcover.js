// api/hardcover/hardcover.js
// Proxy mot Hardcovers GraphQL-API. Kör bara fasta, läsande frågor, så att
// klienten aldrig kan skicka egna frågor/mutationer med vår token.
//
//   POST { isbn }                          -> { editions: [...] }
//   POST { mode: "covers", isbn?, title?, author? } -> { candidates: [...] }
import { requireUser } from "../_lib/auth.js";
import safeParseJSON from "../_lib/safeParseJSON.js";
import { fetchEditionsByIsbn, findCoverCandidates, normalizeIsbn } from "../_lib/hardcover.js";

const MAX_TEXT = 200;

function cleanText(v) {
    return typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "";
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method Not Allowed. Use POST." });
    }

    const { error } = await requireUser(req);
    if (error) return res.status(error.status).json({ error: error.message });

    const body = typeof req.body === "string" ? safeParseJSON(req.body) : req.body ?? {};
    const token = process.env.HARDCOVER_TOKEN;

    try {
        if (body.mode === "covers") {
            const isbn = normalizeIsbn(body.isbn);
            const title = cleanText(body.title);
            const author = cleanText(body.author);
            if (!isbn && !author) {
                return res.status(400).json({ error: "ISBN eller författare krävs för omslagssökning." });
            }
            const candidates = await findCoverCandidates(token, { isbn, title, author });
            return res.status(200).json({ candidates });
        }

        const isbn = normalizeIsbn(body.isbn);
        if (!isbn) {
            return res.status(400).json({ error: "Ett giltigt ISBN (10 eller 13 tecken) krävs." });
        }
        const editions = await fetchEditionsByIsbn(token, isbn);
        return res.status(200).json({ editions });
    } catch (err) {
        console.error("Hardcover proxy error:", err);
        return res.status(502).json({ error: "Hardcover API error" });
    }
}
