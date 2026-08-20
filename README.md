# Book Club App
[![Vercel Status](https://img.shields.io/github/deployments/emorlin/bookclub/production?label=vercel&logo=vercel)](https://bookclub-five-red.vercel.app)



A web application built to manage and track the books read in our private book club.  
The app lets users browse our reading history, see who picked each book, track ratings from different members, and view statistics like highest-rated books, longest reads, and more.

## Features
- Browse all books read by the club with details like author, pages, and ratings.  
- Filter and sort the library.  
- View statistics such as most active reader, top-rated books, and total pages read.  
- Password-protected form to add and update book information.  
- Mark a book as DNF (Did Not Finish): the read date is kept (shown struck-through), the rating is forced to zero, the row is greyed out in the table, and the book is excluded from all statistics.
- Dynamic book cover fetching via ISBN.
- Integration with [Hardcover](https://hardcover.app/) to automatically fetch detailed book information and metadata via GraphQL.
- Automatic Goodreads fallback for missing covers: if a book has no cover image, the book detail page and the book list look one up from a private Goodreads shelf RSS feed before falling back to a placeholder. Shown with a loading spinner and a fade-in once resolved.


## Tech Stack
- **Frontend:** React, Tailwind CSS, React Router  
- **Backend / API:** Contentful (headless CMS) + custom API routes for Hardcover and Goodreads integration
- **Build Tools:** Vite  
- **Hosting:** Vercel (Serverless Functions + Runtime Cache via `@vercel/functions`)

## Live Demo
[https://bookclub-five-red.vercel.app](https://bookclub-five-red.vercel.app)

## Local Development

API routes under `/api` (Hardcover proxy, Contentful writes, Goodreads cover lookup) only run under the Vercel dev server, not plain Vite:

```
npm run dev:local
```

Running `npm run dev` (plain Vite) will serve the frontend but any `/api/*` request will just return the raw source file instead of executing it.

### Environment variables

Required variables (see `.env.local`, gitignored):

| Variable | Used by | Notes |
|---|---|---|
| `HARDCOVER_TOKEN` | `api/hardcover/hardcover.js` | Hardcover GraphQL API token |
| `VITE_CONTENTFUL_*` | frontend Contentful client | space/access/delivery tokens |
| `CONTENTFUL_MANAGEMENT_TOKEN`, `CONTENTFUL_*` | `api/contentful/*` | Contentful Management API |
| `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | auth | Clerk |
| `GOODREADS_RSS_URL` | `api/goodreads/cover.js` | Private "list_rss" shelf feed URL (includes an access key in the query string) used to fall back to a Goodreads cover when Hardcover/Contentful don't have one |

**Important:** `vercel dev` pulls its environment variables from the linked Vercel project (Development environment), not just from local `.env`/`.env.local` files. Any new variable added only to `.env.local` must also be registered in the project, e.g.:

```
vercel env add GOODREADS_RSS_URL development
vercel env add GOODREADS_RSS_URL production
```

Files under `api/` that need to work locally without relying on that cloud sync explicitly reload `.env.local` themselves (see the `if (!process.env.VERCEL) { loadEnv(...) }` guard in `api/goodreads/cover.js` and `api/contentful/utils/contentfulHelpers.js`).

### One-off Contentful migrations

Schema changes to the Contentful content type are applied via small scripts in `scripts/`, run locally with `node`/`npm run <script>` (they reuse the same `CONTENTFUL_MANAGEMENT_TOKEN` / `CONTENTFUL_*` env vars as `api/contentful/*`). Each script is idempotent and safe to re-run.

| Script | Command | Purpose |
|---|---|---|
| `scripts/add-dnf-field.js` | `npm run migrate:add-dnf-field` | Adds the `dnf` (Did Not Finish) boolean field to the book content type. Run once before the DNF feature can be used. |
