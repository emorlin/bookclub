# Book Club App
[![Vercel Status](https://img.shields.io/github/deployments/emorlin/bookclub/production?label=vercel&logo=vercel)](https://bokklubben-bokklubben.vercel.app)



A web application built to manage and track the books read in our private book club.  
The app lets users browse our reading history, see who picked each book, track ratings from different members, and view statistics like highest-rated books, longest reads, and more.

## Features
- Browse all books read by the club with details like author, pages, and ratings.  
- Filter and sort the library.  
- View statistics such as most active reader, top-rated books, and total pages read.  
- Installable as an app (PWA): add to the home screen on iOS/Android or install from desktop Chrome/Edge. Works offline with the last loaded data, caches covers, prompts when a new version is available and refreshes the book list when reopened. Icons are generated from `public/logo.svg` with `npm run generate-icons`.
- Form to add and update book information, restricted to signed-in (Clerk) users listed in `ALLOWED_USER_IDS`.  
- Mark a book as DNF (Did Not Finish): the read date is kept (shown struck-through), the rating is forced to zero, the row is greyed out in the table, and the book is excluded from all statistics.
- Book data and cover lookup via ISBN. If Hardcover has no cover for the edition, "Sök omslag" in the form suggests covers by title/author (often the original edition of a translation); any image URL can also be pasted in. The selected cover is stored in Contentful (`coverImage`).
- Integration with [Hardcover](https://hardcover.app/) to automatically fetch detailed book information and metadata via GraphQL.


## Tech Stack
- **Frontend:** React, Tailwind CSS, React Router  
- **Backend / API:** Contentful (headless CMS) + custom API routes for Hardcover integration and Contentful writes
- **Build Tools:** Vite  
- **Hosting:** Vercel (Serverless Functions + Runtime Cache via `@vercel/functions`)

## Live Demo
[https://bokklubben-bokklubben.vercel.app](https://bokklubben-bokklubben.vercel.app)

## Local Development

API routes under `/api` (Hardcover proxy, Contentful writes) only run under the Vercel dev server, not plain Vite:

```
npm run dev:local
```

Running `npm run dev` (plain Vite) will serve the frontend but any `/api/*` request will just return the raw source file instead of executing it.

### Environment variables

Required variables (see `.env.local`, gitignored):

| Variable | Used by | Notes |
|---|---|---|
| `HARDCOVER_TOKEN` | `api/hardcover/hardcover.js` | Hardcover GraphQL API token (server only, never prefix with `VITE_`) |
| `VITE_CONTENTFUL_*` | frontend Contentful client | space/access/delivery tokens |
| `CONTENTFUL_MANAGEMENT_TOKEN`, `CONTENTFUL_*` | `api/contentful/*` | Contentful Management API |
| `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | auth | Clerk |
| `ALLOWED_USER_IDS` | `api/_lib/auth.js` | Comma-separated Clerk user ids (`user_...`) allowed to add/update books and use the Hardcover lookup. If unset, every signed-in Clerk user is allowed (a warning is logged). |

**Important:** `vercel dev` pulls its environment variables from the linked Vercel project (Development environment), not just from local `.env`/`.env.local` files. Any new variable added only to `.env.local` must also be registered in the project, e.g.:

```
vercel env add ALLOWED_USER_IDS development
vercel env add ALLOWED_USER_IDS production
```

Files under `api/` that need to work locally without relying on that cloud sync explicitly reload `.env.local` themselves (see the `if (!process.env.VERCEL) { loadEnv(...) }` guard in `api/_lib/contentfulHelpers.js`).

### One-off Contentful migrations

Schema changes to the Contentful content type are applied via small scripts in `scripts/`, run locally with `node`/`npm run <script>` (they reuse the same `CONTENTFUL_MANAGEMENT_TOKEN` / `CONTENTFUL_*` env vars as `api/contentful/*`). Each script is idempotent and safe to re-run.

| Script | Command | Purpose |
|---|---|---|
| `scripts/add-dnf-field.js` | `npm run migrate:add-dnf-field` | Adds the `dnf` (Did Not Finish) boolean field to the book content type. Run once before the DNF feature can be used. |
| `scripts/fill-covers.js` | `npm run covers:suggest`, then `npm run covers:apply -- <cover-choices.json> [--yes]` | Finds cover suggestions in Hardcover for every book without `coverImage` and writes a review page (`cover-review/review.html`, gitignored). Pick covers there and download `cover-choices.json`; `covers:apply` shows what would be saved and, with `--yes`, saves and publishes the choices. Books that already have a cover are skipped. |

Shared server code lives in `api/_lib/` (folders starting with `_` are not deployed as Vercel Functions).
