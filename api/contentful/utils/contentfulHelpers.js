import contentfulManagement from "contentful-management";
import { config as loadEnv } from "dotenv";
import safeParseJSON from "../../utils/safeParseJSON.js";
import { verifyToken } from "@clerk/backend";

if (!process.env.VERCEL) {
    loadEnv({ path: ".env.local" });
}

// Gemensam parsing och auth-kontroll via Clerk
export async function parseAndValidate(req) {
    const raw = req.body ?? {};
    const body = typeof raw === "string" ? safeParseJSON(raw) : raw;

    const authHeader = req.headers["authorization"] ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
        return { error: { status: 401, message: "Unauthorized" } };
    }

    try {
        await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
    } catch {
        return { error: { status: 401, message: "Unauthorized" } };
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

function parseDecimal(val) {
    if (val == null || val === "") return null;
    const n = Number(String(val).replace(",", "."));
    return isNaN(n) ? null : n;
}

// Bygg fields-objekt dynamiskt
export function buildFields(body) {
    const locale = process.env.CONTENTFUL_LOCALE;
    const goodreadGrade = parseDecimal(body.goodreadGrade);

    return {
        isbn: body.isbn ? { [locale]: Number(body.isbn) } : undefined,
        bookTitle: body.bookTitle ? { [locale]: body.bookTitle } : undefined,
        author: body.author ? { [locale]: body.author } : undefined,
        pages: body.pages != null ? { [locale]: Number(body.pages) } : undefined,
        pickedBy: body.pickedBy ? { [locale]: body.pickedBy } : undefined,
        eriksGrade: body.eriksGrade != null ? { [locale]: Number(body.eriksGrade) } : undefined,
        tomasGrade: body.tomasGrade != null ? { [locale]: Number(body.tomasGrade) } : undefined,
        mathiasGrade: body.mathiasGrade != null ? { [locale]: Number(body.mathiasGrade) } : undefined,
        goodreadGrade: goodreadGrade != null ? { [locale]: goodreadGrade } : undefined,
        readDate: body.readDate ? { [locale]: body.readDate } : undefined,
        dnf: body.dnf != null ? { [locale]: Boolean(body.dnf) } : undefined,
        bookLink: body.bookLink ? { [locale]: body.bookLink } : undefined,
        authorLink: body.authorLink ? { [locale]: body.authorLink } : undefined,
        authorsSex: body.authorsSex ? { [locale]: body.authorsSex } : undefined,
        country: body.country ? { [locale]: body.country } : undefined,
        releaseYear: body.releaseYear ? { [locale]: body.releaseYear } : undefined,
        coverImage: body.coverImage ? { [locale]: body.coverImage } : undefined,
        genres: body.genres ? { [locale]: body.genres } : undefined,
    };
}
