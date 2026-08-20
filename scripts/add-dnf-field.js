// Engångsskript: lägger till fältet "dnf" (Did Not Finish) på boken-content-typen i Contentful.
// Körs med: node scripts/add-dnf-field.js
import contentfulManagement from "contentful-management";
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

const FIELD_ID = "dnf";
const locale = process.env.CONTENTFUL_LOCALE;

async function run() {
    const required = [
        "CONTENTFUL_MANAGEMENT_TOKEN",
        "CONTENTFUL_SPACE_ID",
        "CONTENTFUL_CONTENT_TYPE_ID",
        "CONTENTFUL_LOCALE",
    ];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        console.error(`Saknar miljövariabler: ${missing.join(", ")}`);
        process.exit(1);
    }

    const mgmt = contentfulManagement.createClient({
        accessToken: process.env.CONTENTFUL_MANAGEMENT_TOKEN,
    });

    const space = await mgmt.getSpace(process.env.CONTENTFUL_SPACE_ID);
    const environment = await space.getEnvironment(process.env.CONTENTFUL_ENVIRONMENT || "master");
    const contentType = await environment.getContentType(process.env.CONTENTFUL_CONTENT_TYPE_ID);

    const existingField = contentType.fields.find((f) => f.id === FIELD_ID);
    if (existingField) {
        console.log(`Fältet "${FIELD_ID}" finns redan på content-typen, gör inget.`);
        return;
    }

    contentType.fields.push({
        id: FIELD_ID,
        name: "DNF (läste inte ut)",
        type: "Boolean",
        localized: false,
        required: false,
        disabled: false,
        omitted: false,
        validations: [],
        defaultValue: { [locale]: false },
    });

    const updatedContentType = await contentType.update();
    await updatedContentType.publish();

    console.log(`Fältet "${FIELD_ID}" har lagts till och content-typen publicerats.`);
}

run().catch((err) => {
    console.error("Migreringen misslyckades:", err);
    process.exit(1);
});
