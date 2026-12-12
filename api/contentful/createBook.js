import { parseAndValidate, getContentfulEnv, parseFields, missingRequired, applyFields } from "../_lib/contentfulHelpers.js";

export default async function handler(req, res) {
    const { body, error } = await parseAndValidate(req);
    if (error) return res.status(error.status).json({ error: error.message });

    const { values, error: fieldError } = parseFields(body);
    if (fieldError) return res.status(400).json({ error: fieldError });

    const missing = missingRequired(values);
    if (missing.length > 0) {
        return res.status(400).json({ error: `Saknar obligatoriska fält: ${missing.join(", ")}` });
    }

    let entry;
    try {
        const env = await getContentfulEnv();

        const existing = await env.getEntries({
            content_type: process.env.CONTENTFUL_CONTENT_TYPE_ID,
            "fields.isbn": values.isbn,
            limit: 1,
        });
        if (existing.items.length > 0) {
            return res.status(409).json({ error: `Det finns redan en bok med ISBN ${values.isbn}` });
        }

        // Tomma fält (null) tas helt enkelt inte med vid skapande.
        const fields = applyFields({}, Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null)));
        entry = await env.createEntry(process.env.CONTENTFUL_CONTENT_TYPE_ID, { fields });
        const published = await entry.publish();

        return res.status(200).json({ id: published.sys.id, action: "created" });
    } catch (e) {
        console.error("Contentful create failed:", e);

        // Lämna inga opublicerade utkast kvar om publiceringen misslyckades.
        if (entry) {
            await entry.delete().catch((deleteError) => console.error("Could not delete draft entry:", deleteError));
        }

        return res.status(500).json({ error: "Kunde inte spara boken i Contentful" });
    }
}
