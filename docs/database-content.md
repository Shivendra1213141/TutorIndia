# Section-based website content

Runtime website content is stored in the `contentsections` collection using the `ContentSection` model. Each document has its own `key`, `value`, `revision`, update timestamps and optional `updatedBy`. There is no active global content document or whole-site update endpoint.

Examples include `branding`, `catalog.cities`, `catalog.subjects`, `catalog.levels`, `faqs.home`, `defaults`, `images` and `seo`. Website text is split by component, such as `copy.Home.Home`, `copy.Home.SearchBar`, `copy.Admin.Settings` and `copy.theme`.

Payment/contact settings retain their separate `settings` collection. Accounts, profiles, uploads, payments and other user records keep their existing collections. Connection secrets and infrastructure settings remain in the environment.

## Read and update APIs

- `GET /api/admin/content`: section metadata only: keys, revisions and timestamps. It does not read or return section values.
- `GET /api/admin/content/:key`: load one selected section.
- `PATCH /api/admin/content/:key`: apply field-level JSON Patch operations to that section with its expected revision.
- `PUT /api/admin/content`: retired; returns HTTP 410 rather than accepting a whole-site replacement.
- `GET /api/content`: public metadata index only.
- `GET /api/content/sections?keys=branding,seo`: batch-read explicitly requested sections. Scoped component selectors such as `copy.Home.*` are supported; broad root wildcards are rejected.

For example, editing the brand name sends only:

```json
{
    "revision": 3,
    "operations": [
        { "op": "replace", "path": "/name", "value": "Your brand" }
    ]
}
```

The revision must come from the latest GET for that section. Changes to other sections do not invalidate it. Two stale edits to the same section result in a 409 conflict. Patches support add, replace and remove with JSON Pointer paths; unsafe object paths and invalid references are rejected.

The server validates the edited section and only loads related catalogue sections when checking references. It never validates a branding or text edit by loading the complete site. A successful PATCH returns the updated section, without unrelated values.

## Admin editor

Open **Admin > Content**, filter section names, select a section and edit its fields. Only that section is fetched. **Publish this section** computes a minimal patch from its original value and draft. Import/export applies to the selected section; full-site file replacement through Admin has been removed. Existing text keys cannot be removed or moved into another component's section.

Text is searchable within the selected component. Preserve placeholders such as `{0}`, `{brand}`, `{city}` and `{registrationFee}`. Values render as text, not arbitrary HTML. Keep catalogue IDs, slugs and names stable when profiles or links reference them. For a linked rename, add the new identifier first, update dependent sections, then remove the old identifier once unreferenced.

## Public loading and caching

`shared/content-sections.js` declares route dependencies. Server rendering fetches only the sections needed for the requested page, including shared header/footer data. The browser hydrates from those same sections, caches sections independently and fetches missing parts on navigation. Public responses support HTTP revalidation.

Publishing in Admin updates just the matching entry in the current browser cache. Other tabs refresh active sections when they regain visibility. Server-side catalogue validation reads catalogue/default sections; sitemap queries read cities and subjects without loading website text. No mutable global content object is shared between SSR requests.

## Migrate existing data

From `server/`:

```powershell
# Validate the seed JSON without a database connection or writes:
node src/migrate-content.js --dry-run

# Initialize or migrate sections:
npm run migrate:content

# Initialize missing sections from another dataset:
node src/migrate-content.js --file ./data/my-content.json
```

The complete initial dataset remains `server/data/site-content.json`; it is an input file, never a runtime fallback. On an existing database, the migration splits the current legacy `sitecontents` document, preserving its live admin edits rather than replacing them with seed values. Each missing section is inserted independently. Existing section edits and settings are never overwritten, and interrupted migrations can be safely rerun.

The legacy document is retained as a migration/rollback backup and is not read or written by normal application APIs. After migration, new edits belong to `contentsections`. Subsequent migration reruns preserve those edits. To update an existing section, import its section export in Admin or use its PATCH endpoint.

Run the migration during deployment before enabling the new admin editor. Missing required sections produce actionable migration errors or HTTP 503, not a fallback to hardcoded data. Both Docker images include the migration command and seed JSON. All user records and existing file references remain intact.

## Verification

Run `npm test` from `server/`. Tests cover metadata-only listing, scoped reads, minimal patch generation, pointer safety, independent revisions, concurrent conflicts, catalogue validation, live legacy-data migration, interrupted migration recovery, route-specific SSR loading and request isolation.
