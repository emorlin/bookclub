import { parseAndValidate, getContentfulEnv, parseFields, missingRequired, applyFields } from "../_lib/contentfulHelpers.js";

const ENTRY_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export default async function handler(req, res) {
    const { body, error } = await parseAndValidate(req);
    if (error) return res.status(error.status).json({ error: error.message });

    // Boken identifieras med sitt Contentful-id, inte med ISBN – annars
    // skulle en ändring av ISBN i formuläret träffa fel bok (eller ingen).
    const id = typeof body.id === "string" ? body.id : "";
    if (!ENTRY_ID_PATTERN.test(id)) {
        return res.status(400).json({ error: "Ett giltigt bok-id krävs för update" });
    }

    const { values, error: fieldError } = parseFields(body);
    if (fieldError) return res.status(400).json({ error: fieldError });

    // Obligatoriska fält får inte tömmas.
    const clearedRequired = missingRequired(values).filter((field) => field in values);
    if (clearedRequired.length > 0) {
        return res.status(400).json({ error: `Obligatoriska fält kan inte tömmas: ${clearedRequired.join(", ")}` });
    }

    try {
        const env = await getContentfulEnv();

        let entry;
        try {
            entry = await env.getEntry(id);
        } catch (e) {
            if (e?.name === "NotFound" || e?.status === 404) {
                return res.status(404).json({ error: "Boken hittades inte" });
            }
            throw e;
        }

        if (entry.sys.contentType.sys.id !== process.env.CONTENTFUL_CONTENT_TYPE_ID) {
            return res.status(404).json({ error: "Boken hittades inte" });
        }

        if (values.isbn != null && values.isbn !== entry.fields.isbn?.[process.env.CONTENTFUL_LOCALE]) {
            const duplicate = await env.getEntries({
                content_type: process.env.CONTENTFUL_CONTENT_TYPE_ID,
                "fields.isbn": values.isbn,
                "sys.id[ne]": id,
                limit: 1,
            });
            if (duplicate.items.length > 0) {
                return res.status(409).json({ error: `Det finns redan en annan bok med ISBN ${values.isbn}` });
            }
        }

        applyFields(entry.fields, values);

        const updated = await entry.update();
        const published = await updated.publish();

        return res.status(200).json({ id: published.sys.id, action: "updated" });
    } catch (e) {
        console.error("Contentful update failed:", e);
        return res.status(500).json({ error: "Kunde inte uppdatera boken i Contentful" });
    }
}
