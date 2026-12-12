// Fyller i coverImage för böcker som saknar omslag.
//
//   npm run covers:suggest
//       Söker omslagsförslag i Hardcover för alla böcker utan coverImage och
//       skriver granskningssidan cover-review/review.html. Öppna den, välj
//       omslag per bok och klicka "Ladda ner val" (sparar cover-choices.json).
//
//   npm run covers:apply -- <sökväg till cover-choices.json> [--yes]
//       Visar vad som skulle sparas. Med --yes sparas och publiceras valen i
//       Contentful. Böcker som redan har fått ett omslag hoppas över.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import contentfulManagement from "contentful-management";
import { config as loadEnv } from "dotenv";
import { findCoverCandidates } from "../api/_lib/hardcover.js";

loadEnv({ path: ".env.local", quiet: true });

const OUT_DIR = "cover-review";
const DELAY_MS = 3500; // Hardcover tillåter 60 anrop/min; varje bok gör upp till 3.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function requireEnv(keys) {
    const missing = keys.filter((k) => !process.env[k]);
    if (missing.length > 0) {
        console.error(`Saknar miljövariabler i .env.local: ${missing.join(", ")}`);
        process.exit(1);
    }
}

async function getEnvironment() {
    requireEnv(["CONTENTFUL_MANAGEMENT_TOKEN", "CONTENTFUL_SPACE_ID", "CONTENTFUL_CONTENT_TYPE_ID", "CONTENTFUL_LOCALE"]);
    const mgmt = contentfulManagement.createClient({ accessToken: process.env.CONTENTFUL_MANAGEMENT_TOKEN });
    const space = await mgmt.getSpace(process.env.CONTENTFUL_SPACE_ID);
    return space.getEnvironment(process.env.CONTENTFUL_ENVIRONMENT || "master");
}

async function getAllEntries(env) {
    const items = [];
    for (let skip = 0; ; ) {
        const page = await env.getEntries({ content_type: process.env.CONTENTFUL_CONTENT_TYPE_ID, limit: 500, skip });
        items.push(...page.items);
        skip += page.items.length;
        if (page.items.length === 0 || skip >= page.total) return items;
    }
}

async function suggest() {
    requireEnv(["HARDCOVER_TOKEN"]);
    const env = await getEnvironment();
    const locale = process.env.CONTENTFUL_LOCALE;
    const field = (entry, name) => entry.fields[name]?.[locale];

    const missing = (await getAllEntries(env)).filter((e) => !field(e, "coverImage"));
    console.log(`${missing.length} böcker saknar omslag. Söker förslag (tar ca ${Math.ceil((missing.length * DELAY_MS) / 60000)} min)...`);

    const books = [];
    for (const [i, entry] of missing.entries()) {
        const book = {
            id: entry.sys.id,
            isbn: String(field(entry, "isbn") ?? ""),
            title: field(entry, "bookTitle") ?? "",
            author: field(entry, "author") ?? "",
            candidates: [],
        };
        try {
            book.candidates = await findCoverCandidates(process.env.HARDCOVER_TOKEN, book);
        } catch (e) {
            console.error(`  Fel för "${book.title}": ${e.message}`);
            book.error = true;
        }
        books.push(book);
        console.log(`  [${i + 1}/${missing.length}] ${book.title} – ${book.candidates.length} förslag`);
        await sleep(DELAY_MS);
    }

    await mkdir(OUT_DIR, { recursive: true });
    const file = path.join(OUT_DIR, "review.html");
    await writeFile(file, renderReviewPage(books), "utf8");

    const withExact = books.filter((b) => b.candidates.some((c) => c.source !== "författare")).length;
    console.log(`\nKlart. ${withExact} böcker har en säker träff (ISBN/titel), ${books.filter((b) => b.candidates.length === 0).length} har inga förslag alls.`);
    console.log(`Öppna ${path.resolve(file)} i webbläsaren, välj omslag och klicka "Ladda ner val".`);
}

async function apply(choicesPath, confirmed) {
    if (!choicesPath) {
        console.error("Ange sökvägen till cover-choices.json: npm run covers:apply -- <fil> [--yes]");
        process.exit(1);
    }
    const choices = JSON.parse(await readFile(choicesPath, "utf8")).filter((c) => c.url);
    for (const c of choices) {
        const url = new URL(c.url); // kastar vid ogiltig adress
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`Ogiltig adress för ${c.title}: ${c.url}`);
    }

    console.log(`${choices.length} omslag att spara${confirmed ? "" : " (provkörning – inget sparas, kör med --yes för att spara)"}:`);
    const env = await getEnvironment();
    const locale = process.env.CONTENTFUL_LOCALE;
    let saved = 0;

    for (const choice of choices) {
        const entry = await env.getEntry(choice.id);
        if (entry.fields.coverImage?.[locale]) {
            console.log(`  hoppar över (har redan omslag): ${choice.title}`);
            continue;
        }
        console.log(`  ${choice.title} -> ${choice.url}`);
        if (!confirmed) continue;

        entry.fields.coverImage = { [locale]: choice.url };
        const updated = await entry.update();
        await updated.publish();
        saved++;
        await sleep(300); // Contentfuls Management API tillåter ca 7 anrop/s
    }

    if (confirmed) console.log(`\nSparade och publicerade ${saved} omslag.`);
}

function renderReviewPage(books) {
    // Data bäddas in som JSON (med "<" escapat) och sidan byggs med DOM-API:er,
    // så att titlar/adresser aldrig tolkas som HTML.
    const data = JSON.stringify(books).replace(/</g, "\\u003c");
    return `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<title>Välj omslag – Bokklubben</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background: #f6f3ec; color: #1a1208; }
  header { position: sticky; top: 0; background: #1a1208; color: #f0ead8; padding: 12px 24px; display: flex; gap: 16px; align-items: center; z-index: 1; }
  header button { font-size: 15px; padding: 8px 14px; border-radius: 6px; border: 0; background: #c9963c; color: #1a1208; font-weight: 600; cursor: pointer; }
  main { max-width: 1100px; margin: 0 auto; padding: 16px 24px 80px; }
  section { background: #fff; border: 1px solid #e3dccb; border-radius: 10px; padding: 14px 16px; margin: 14px 0; }
  h2 { font-size: 17px; margin: 0; }
  .meta { font-size: 13px; color: #6b5d45; margin: 2px 0 10px; }
  .options { display: flex; flex-wrap: wrap; gap: 10px; }
  label.opt { width: 92px; font-size: 11px; text-align: center; cursor: pointer; border: 3px solid transparent; border-radius: 6px; padding: 3px; }
  label.opt:has(input:checked) { border-color: #4f46e5; background: #eef; }
  label.opt input { display: block; margin: 0 auto 4px; }
  label.opt img { width: 80px; height: 120px; object-fit: cover; border-radius: 3px; background: #eee; }
  label.none { display: flex; flex-direction: column; justify-content: center; height: 150px; }
  .src { display: inline-block; margin-top: 2px; padding: 0 5px; border-radius: 8px; background: #eee; }
  .src.isbn, .src.titel { background: #d1fae5; }
  .custom { margin-top: 10px; font-size: 13px; }
  .custom input { width: 70%; padding: 5px; }
</style>
</head>
<body>
<header>
  <strong>Välj omslag</strong>
  <span id="count"></span>
  <span style="flex:1"></span>
  <button id="download" type="button">Ladda ner val (cover-choices.json)</button>
</header>
<main>
  <p>Grönmärkta förslag är säkra träffar (samma ISBN eller titel). "författare" är andra böcker av samma författare – ofta originalutgåvan om er bok är en översättning. Förvalt är den säkra träffen om det finns en, annars "Inget". Du kan också klistra in en egen bildadress.</p>
  <div id="books"></div>
</main>
<script>
const books = ${data};
const root = document.getElementById("books");
const el = (tag, props = {}, children = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };

books.forEach((b, i) => {
  const name = "b" + i;
  const best = b.candidates.find((c) => c.source !== "författare");
  const options = el("div", { className: "options" });

  const noneInput = el("input", { type: "radio", name, value: "", checked: !best });
  options.append(el("label", { className: "opt none" }, [noneInput, "Inget"]));

  for (const c of b.candidates) {
    const input = el("input", { type: "radio", name, value: c.url, checked: best === c });
    const img = el("img", { src: c.url, alt: "", loading: "lazy" });
    const caption = el("div", { textContent: c.title || "" });
    const src = el("span", { className: "src " + (c.source === "författare" ? "" : c.source), textContent: c.source });
    options.append(el("label", { className: "opt", title: (c.title || "") + " – " + (c.authors || []).join(", ") }, [input, img, caption, src]));
  }

  const custom = el("input", { type: "url", placeholder: "Egen bildadress (https://...) – går före valet ovan" });
  custom.dataset.custom = name;
  const preview = el("img", { alt: "", style: "width:40px;height:60px;object-fit:cover;vertical-align:middle;margin-left:8px;display:none" });
  custom.addEventListener("input", () => { preview.src = custom.value; preview.style.display = custom.value ? "inline" : "none"; updateCount(); });

  root.append(el("section", {}, [
    el("h2", { textContent: b.title }),
    el("div", { className: "meta", textContent: b.author + " · ISBN " + b.isbn + (b.error ? " · sökningen misslyckades" : "") }),
    options,
    el("div", { className: "custom" }, [custom, preview]),
  ]));
});

function choices() {
  return books.map((b, i) => {
    const custom = document.querySelector('[data-custom="b' + i + '"]').value.trim();
    const picked = document.querySelector('input[name="b' + i + '"]:checked');
    return { id: b.id, title: b.title, url: custom || (picked ? picked.value : "") };
  });
}

function updateCount() {
  const n = choices().filter((c) => c.url).length;
  document.getElementById("count").textContent = n + " av " + books.length + " böcker får ett omslag";
}
root.addEventListener("change", updateCount);
updateCount();

document.getElementById("download").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(choices(), null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: "cover-choices.json" });
  document.body.append(a); a.click(); a.remove();
});
</script>
</body>
</html>
`;
}

const [command, ...rest] = process.argv.slice(2);
const run = command === "suggest" ? suggest() : command === "apply" ? apply(rest.find((a) => !a.startsWith("--")), rest.includes("--yes")) : null;

if (!run) {
    console.error("Använd: node scripts/fill-covers.js suggest | apply <fil> [--yes]");
    process.exit(1);
}
run.catch((err) => {
    console.error("Misslyckades:", err);
    process.exit(1);
});
