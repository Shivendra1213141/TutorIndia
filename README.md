# Tutor Setu

Home and online tutor marketplace for Chandigarh, Panchkula and Mohali. Covers LKG through college, JEE/NEET, creative activities and career/academic guidance.
React (Vite) frontend + Node.js/Express + MongoDB backend.

## What's included

**Pages:** Home · Home tuition by city (`/home-tuition/chandigarh`) · City + subject (`/home-tuition/chandigarh/physics`) · Subject (`/tuition/physics`) · Find tutors (filters, sort, pagination) · Tutor profile with reviews and demo booking · Post requirement (creates a parent account inline) · Tuition jobs feed · Become a tutor (2-step signup) · Login / Register · Parent dashboard · Tutor dashboard · Admin panel · How it works · Contact · Terms · 404

**Tutor onboarding**
1. Tutor creates an account and teaching profile.
2. Uploads Aadhaar (image/PDF) + last 4 digits. Only the last 4 digits are stored.
3. Pays the registration fee to your UPI ID (QR code + "Open UPI app" link), uploads the screenshot directly to private Google Cloud Storage, then confirms the screenshot and UTR with the backend.
4. Admin approves the payment and verifies Aadhaar → profile goes live and the tutor can apply to tuitions.

**Admin panel** (`/admin`): review payment screenshots, verify Aadhaar, suspend tutors, block users, delete requirements, and change the **registration fee, UPI ID and support contacts** under Settings. The **Content** tab loads and edits one section at a time: catalogue lists, branding, images, FAQs, component text, SEO and form defaults. Publishing sends only changed fields. Section JSON import/export is available.

**Tricity launch:** the initial JSON migration catalogue includes three cities, 218 sectors/localities/nearby residential areas and 35 subjects, activities and support services. Parents can search by city plus sector/phase/PIN code. `/subjects` groups the catalogue by learning stage, and `/online-tuition/<city>` provides dedicated online tuition pages. New tutor profiles and requirements must choose a Tricity city. Existing out-of-area data is retained privately rather than deleted.

**Verification:** public tutor search, profile pages, demo booking and sitemap inclusion all require an active profile, approved registration payment, completed Aadhaar verification and a Tricity city. Sample tutors are excluded from public listings; sample data never creates a real identity-verification claim or review rating.

**Contacts and WhatsApp group:** choose the official phone, domain mailbox and WhatsApp group invite in Admin → Settings. A configured group invite opens directly from the contact section, footer and public-page floating button; leave it empty to hide those links. Registration and tuition requests use the website forms. No WhatsApp Business account, API credentials, message automation or Google Forms integration is used. `settings.whatsappGroupUrl` in the migration JSON supplies the initial group link. Existing settings are always preserved.

**Appearance:** one header button shows the current theme icon on desktop and mobile. Clicking cycles through Light, Dark and System. The default follows the system; an explicit choice is saved in browser storage and synchronized across tabs. A small script in `client/index.html` applies the preference before styles load, including on server-rendered pages. Both palettes cover public pages, forms, dropdowns, account dashboards, admin tables, modals and payment panels. QR codes retain a white scan area. Theme tokens live in `client/src/styles.css`.

**Contact sharing rules**
- Parent's number is hidden from the tuition feed. A tutor sees it only after the parent shortlists them, or when the parent books a demo with them.
- Tutor's number is shown to a parent when the tutor applies to their requirement or accepts their demo.
- Aadhaar files and payment screenshots are never public; read access is issued only to admins.

**Badges:** "Aadhaar verified" appears only after an admin approves it. Degrees are shown as "Stated by tutor". To change that wording, edit `TrustBadges` in `client/src/components/ui.jsx`.

**File uploads:** profile photos, Aadhaar documents and payment proofs upload directly from the browser to GCS and attach to database records after API verification. They share `/api/uploads`, the frontend upload helper and the generalized `GcsHelper`. Photos are public; identity documents and receipts require admin access. See [GCS upload setup](docs/gcs-uploads.md). Existing local files remain readable.

## Formatting

Prettier uses 4-space indentation across the frontend, backend, shared helpers, tests and JSON data. Run these commands from the repository root:

```bash
npm install
npm run format
npm run format:check
```

Generated builds, dependency lockfiles, uploads, images and environment files are excluded. `.editorconfig` uses the same indentation and line endings.

## Run locally

Requirements: Node 18+, MongoDB (local or a free MongoDB Atlas cluster).

Infrastructure settings are supplied by `server/.env`; `server/src/config.js` loads and validates connection, deployment and initial admin credentials. Copy `server/.env.example` when setting up another machine. `CLIENT_DIST` and `SSR_ENTRY` resolve relative to `server/`. Deployment environment variables take precedence over the local env file.

Business data and website copy come from independently versioned MongoDB content sections, with no bundled catalogue fallback. Initialize a new database with `npm run migrate:content` from `server/`, then edit the data in **Admin → Content** and **Admin → Settings**. The complete initial dataset is `server/data/site-content.json`. See [database content and migration](docs/database-content.md) for validation, imports and deployment instructions.

`server/.env` is ignored by Git and excluded from Docker images. `ADMIN_*` values bootstrap the first admin only; changing them does not reset existing accounts. Secrets and infrastructure settings remain in the environment and are never included in the public content API.

```bash
# 1. Backend
cd server
cp .env.example .env          # set MONGO_URI, JWT_SECRET, ADMIN_*
npm install
npm run migrate:content       # required: initialize database content and settings
npm run seed:demo             # optional: admin + 8 sample tutors + 6 sample requirements
npm run dev                   # API on http://localhost:5050

# 2. Frontend (second terminal)
cd client
npm install
npm run images                # downloads the site photos into public/images (once)
npm run dev                   # site on http://localhost:5173
```

Log in at `/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (default `admin@tutorsetu.in` / `Admin@12345`). **Change this password** in Admin → Settings.

Sample accounts from `seed:demo` use the password `Sample@123` (e.g. `parent@sample.tutorsetu.in`). Remove all sample data with `npm run seed -- --clear-demo`.

## Deploy (single server)

The Express server serves the built React app, so one Node process runs the whole site.

```bash
cd client && npm install && npm run images && npm run build   # creates client/dist/client + dist/server
cd ../server && npm install --omit=dev
npm run migrate:content       # insert initial content; preserves existing admin edits
NODE_ENV=production npm start
```

Production checklist:
- Set a long random `JWT_SECRET` (the server refuses to start in production without one).
- Use MongoDB Atlas (or a managed MongoDB) for `MONGO_URI`.
- Keep `server/uploads/` on a persistent disk and back it up. On platforms with ephemeral disks (Render free tier, Heroku), uploaded files are lost on restart; mount a persistent volume or move uploads to S3/GCS.
- Set `SITE_URL=https://www.yourdomain.in` in `server/.env` (used in canonical links, sitemap and social previews).
- Put the site behind HTTPS (Nginx + Let's Encrypt, or your host's TLS).
- If the frontend is hosted separately, build it with `VITE_API_URL=https://api.yourdomain.in` and add that frontend origin to `CLIENT_ORIGIN`.

## SEO: what's built in

To see exactly what Google sees, run the production build (`npm run build` in `client/`, then `npm start` in `server/`) and open http://localhost:5050. The Vite dev server on :5173 renders in the browser only.

- **Server-side rendering.** Every public page is rendered to full HTML on the server, with its title, description, canonical URL, Open Graph tags and tutor data already in the page. Unknown pages and tutors return a real `404`.
- **Landing pages for local searches:** `/home-tuition/<city>`, `/home-tuition/<city>/<subject>`, `/online-tuition/<city>` and `/tuition/<subject>` cover Chandigarh, Panchkula and Mohali. City pages expose the sector/locality directory and scope each locality search to its city. Titles, descriptions, breadcrumbs and service data use the Tricity launch area.
- **Structured data (schema.org JSON-LD):** EducationalOrganization, WebSite, FAQPage, BreadcrumbList, Service and Person (tutor profiles). Tutor images use absolute URLs, including when uploads are hosted on a separate API domain. FAQ markup describes visible content; it does not guarantee a Google rich result.
- **`/sitemap.xml`** includes public static pages, city and subject pages, and up to 45,000 live tutor profiles. Tutor entries use their actual update timestamp; pages without a reliable modification date omit `lastmod`.
- **Indexing controls:** login, registration and account pages expose `noindex`. They remain crawlable so search engines can read that instruction. `/robots.txt` discourages API crawling.
- **Search and pagination:** unfiltered tutor and job listing pages have crawlable Previous/Next links and a separate canonical URL for each page. Filtered/sorted searches use `noindex, follow`; curated city and subject landing pages remain indexable. Tracking parameters are excluded from canonical URLs and listing API requests.
- **Status codes:** unknown routes, invalid location/subject pages, missing tutors and out-of-range listing pages return `404`. API/rendering failures and missing SSR builds return retryable `503` responses with `noindex`, rather than an indexable empty app. Route casing and trailing slashes redirect permanently to the normalized path.
- Gzip compression, long-cache static assets, lazy-loaded images with alt text, mobile-friendly layout, and a WhatsApp group link configured in Admin → Settings.

**Edit website data:** use Admin → Content for cities/localities, subjects, classes, boards, learning stages, branding, FAQs, images, page text, SEO and form defaults. The UI, API validation, server-rendered pages and sitemap read the required database sections. Admin publishes field-level patches to the selected section; unrelated sections are neither loaded nor replaced. Edits require no rebuild or restart. `shared/catalog.js` contains pure lookup helpers only. `server/data/site-content.json` is used only for initialization and migration, never as a runtime fallback. Images accept local paths or HTTP(S) URLs.

Set `SITE_URL` to the final HTTPS production origin before launch so canonicals, structured data and sitemap URLs consistently use the same domain. Redirect alternate domains and HTTP to that origin at your hosting proxy. The existing `client/vercel.json` serves a browser-only preview; it does **not** provide the Express server rendering, sitemap or HTTP status handling described above. Use the single-server deployment or the root Dockerfile for those features.

Run the SEO regression checks from `server/` with `npm run test:seo`. This rebuilds both frontend bundles and checks rendered HTML across all configured city/subject pages, pagination, metadata, structured data, redirects, sitemap dates and failure statuses. Tests use fixture API data and do not need a running MongoDB database.

Run `npm test` from `server/` for configuration, SEO, theme, catalogue, group-link, section publication, migration and upload checks. Tests use mocked MongoDB operations and make no requests to WhatsApp.

### Getting to the top of Google (things code can't do)

No website can guarantee the #1 position. Rankings for "home tuition" and "home tutor near me" depend heavily on things outside the code:

1. **Google Business Profile.** Create one for your business, with your phone, service areas and photos. This drives the map results for "home tutor near me", which show above normal results.
2. **Google Search Console.** Verify your domain (put the HTML-tag code in `GOOGLE_SITE_VERIFICATION`), submit `https://yourdomain/sitemap.xml`, and watch which searches you appear for.
3. **Reviews.** Ask every happy parent for a Google review. Review count and rating strongly affect local rankings.
4. **Unique local content.** Add a few real lines per city in `site.js` (popular schools, exam dates, your tutors' results). Near-identical city pages rank worse.
5. **Links and listings.** Get listed on Justdial, Sulekha and local school or coaching directories with the same name, phone and address everywhere.
6. **Speed and HTTPS.** Host in India (or behind a CDN) with HTTPS. Check your pages with Google PageSpeed Insights.

Expect new domains to take 2–6 months to rank for competitive searches.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `/register-tutor`, `/login`, `/change-password` · `GET /api/auth/me` |
| Tutors | `GET /api/tutors` (search) · `GET /api/tutors/:id` · `GET/PUT /api/tutors/me/profile` · `POST /api/tutors/me/aadhaar`, `/me/photo` |
| Payments | `GET /api/payments/settings` · `POST /api/payments` (screenshot + UTR) |
| Requirements | `POST /api/requirements` · `GET /mine` · `PATCH /:id` · `GET /feed` · `POST /:id/apply` |
| Applications | `GET /api/applications/mine` · `PATCH /api/applications/:id` |
| Demos | `POST /api/demos` · `GET /mine` · `PATCH /:id` · `POST /:id/review` |
| Admin | `/api/admin/stats`, `/payments`, `/tutors`, `/tutors/:id/aadhaar`, `/tutors/:id/status`, `/files/:kind/:id`, `/requirements`, `/users`, `/settings` |

## Project layout

```
shared/
  catalog.js              cities, sectors, subjects, stages and board options
server/
  src/index.js            start-up, creates the first admin
  src/app.js              Express app, routes, error handling
  src/seo.js              server-side rendering, sitemap.xml, robots.txt
  src/models/index.js     User, Tutor, Payment, Requirement, Application, Demo, Review, Settings
  src/routes/*.js         auth, tutors, payments, requirements, demos, admin
  src/seed.js             admin + optional sample data
  uploads/public          profile photos (public)
  uploads/private         Aadhaar + payment screenshots (admin only)
client/
  src/lib/site.js         brand, FAQs and photos; re-exports shared catalogue
  src/entry-server.jsx    server renderer · src/entry-client.jsx browser entry
  src/App.jsx             route table (shared by browser and server)
  src/pages/SeoPages.jsx  city, city + subject and subject landing pages
  src/pages/*.jsx         one file per page
  src/components/         layout, cards, shared form fields
  src/lib/                API client, auth context, constants
  src/styles.css          shared light/dark design tokens and styles
```

## Not included yet (good next steps)

- Application/payment status notifications by SMS or email
- Forgot-password flow (needs an email or SMS provider)
- Automatic payment confirmation (requires a gateway such as Razorpay instead of manual UPI screenshots)
# TutorIndia
