import contentfulManagement from "contentful-management";
import { config as loadEnv } from "dotenv";
import safeParseJSON from "./safeParseJSON.js";
import { requireUser } from "./auth.js";

if (!process.env.VERCEL) {
    loadEnv({ path: ".env.local" });
}

// Gemensam metod-, auth- (Clerk + ALLOWED_USER_IDS) och body-kontroll
export async function parseAndValidate(req) {
    if (req.method !== "POST") {
        return { error: { status: 405, message: "Method Not Allowed" } };
    }

    const { error } = await requireUser(req);
    if (error) return { error };

    const raw = req.body ?? {};
    const body = typeof raw === "string" ? safeParseJSON(raw) : raw;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { error: { status: 400, message: "Ogiltig request body" } };
    }

    return { body };
}

// Setup Contentful client
export async function getContentfulEnv() {
    const mgmt = contentfulManagement.createClient({
        accessToken: process.env.CONTENTFUL_MANAGEMENT_TOKEN,
    });

    const space = await mgmt.getSpace(process.env.CONTENTFUL_SPACE_ID);
    return space.getEnvironment(process.env.CONTENTFUL_ENVIRONMENT || "master");
}

// --- Fältdefinitioner -------------------------------------------------------
// Matchar content-typen "book" i Contentful. `parse` returnerar:
//   - null        -> fältet är tomt (rensas vid update)
//   - ett värde   -> sparas
//   - kastar      -> ogiltigt värde (400)

class ValidationError extends Error {}

const text = (max) => (v) => {
    const s = String(v).trim();
    if (s === "") return null;
    if (s.length > max) throw new ValidationError(`får vara max ${max} tecken`);
    return s;
};

const integer = (min, max) => (v) => {
    const s = String(v).trim();
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isInteger(n) || n < min || n > max) throw new ValidationError(`måste vara ett heltal ${min}–${max}`);
    return n;
};

const decimal = (min, max) => (v) => {
    const s = String(v).trim().replace(",", ".");
    if (s === "") return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < min || n > max) throw new ValidationError(`måste vara ett tal ${min}–${max}`);
    return n;
};

const url = (v) => {
    const s = String(v).trim();
    if (s === "") return null;
    let parsed;
    try {
        parsed = new URL(s);
    } catch {
        throw new ValidationError("måste vara en giltig URL");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new ValidationError("måste börja med http(s)://");
    return s;
};

const isbn = (v) => {
    const s = String(v).trim().replace(/[-\s]/g, "");
    if (s === "") return null;
    if (!/^(\d{10}|\d{13})$/.test(s)) {
        throw new ValidationError("måste vara 10 eller 13 siffror (ISBN med X kan inte sparas)");
    }
    return Number(s);
};

const date = (v) => {
    const s = String(v).trim();
    if (s === "") return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new ValidationError("måste vara ett datum (ÅÅÅÅ-MM-DD)");
    return s;
};

const oneOf = (values) => (v) => {
    const s = String(v).trim();
    if (s === "") return null;
    if (!values.includes(s)) throw new ValidationError(`måste vara en av: ${values.join(", ")}`);
    return s;
};

const bool = (v) => v === true || v === "true" || v === "on";

const READERS = ["Erik", "Tomas", "Mathias"];

const FIELD_PARSERS = {
    isbn,
    bookTitle: text(256),
    author: text(256),
    pages: integer(1, 10000),
    pickedBy: oneOf(READERS),
    eriksGrade: decimal(0, 5),
    tomasGrade: decimal(0, 5),
    mathiasGrade: decimal(0, 5),
    goodreadGrade: decimal(0, 5),
    readDate: date,
    dnf: bool,
    bookLink: url,
    authorLink: url,
    authorsSex: oneOf(["Male", "Female"]),
    country: text(100),
    releaseYear: text(10),
    coverImage: url,
    genres: text(2000),
};

// Fält som Contentful kräver för att en post ska kunna publiceras.
export const REQUIRED_FIELDS = [
    "isbn",
    "bookTitle",
    "author",
    "pickedBy",
    "eriksGrade",
    "tomasGrade",
    "mathiasGrade",
    "goodreadGrade",
    "authorsSex",
];

/**
 * Tolkar och validerar body mot FIELD_PARSERS. Bara fält som finns med i
 * body tas med. Returnerar { values } där tomma fält är `null`, eller
 * { error } med ett läsbart felmeddelande.
 */
export function parseFields(body) {
    const values = {};
    const errors = [];

    for (const [field, parse] of Object.entries(FIELD_PARSERS)) {
        if (!(field in body) || body[field] === undefined) continue;
        try {
            values[field] = body[field] === null ? null : parse(body[field]);
        } catch (e) {
            if (!(e instanceof ValidationError)) throw e;
            errors.push(`${field} ${e.message}`);
        }
    }

    return errors.length > 0 ? { error: `Ogiltiga fält: ${errors.join("; ")}` } : { values };
}

export function missingRequired(values) {
    return REQUIRED_FIELDS.filter((field) => values[field] == null);
}

/**
 * Applicerar tolkade värden på ett Contentful-fields-objekt (muterar).
 * `null` tar bort fältet, övriga värden sätts för aktuell locale.
 */
export function applyFields(target, values) {
    const locale = process.env.CONTENTFUL_LOCALE;
    for (const [field, value] of Object.entries(values)) {
        if (value === null) {
            delete target[field];
        } else {
            target[field] = { ...(target[field] ?? {}), [locale]: value };
        }
    }
    return target;
}
