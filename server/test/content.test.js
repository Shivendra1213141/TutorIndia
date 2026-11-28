import '../test-support/env.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { ContentSection, SiteContent, Settings, User, Tutor, Requirement } from '../src/models/index.js';
import { config } from '../src/config.js';
import { signToken } from '../src/middleware/auth.js';
import { contentSchema } from '../src/services/content.js';
import { migrateContent } from '../src/migrate-content.js';
import { contentFixture, migrationFixture, mockContent, sectionResponse } from '../test-support/content.js';
import { splitContent, assembleContent, contentSectionsForUrl, sectionQueryPath } from '../../shared/content-sections.js';
import { contentDiff, applyContentPatch } from '../../shared/content-patch.js';
import { render } from '../../client/dist/server/entry-server.js';

test('section partitioning preserves the dataset and JSON patches send only edited fields', () => {
    assert.equal(contentSchema.safeParse(contentFixture).success, true);
    assert.deepEqual(assembleContent(splitContent(contentFixture)), contentFixture);
    const updated = { ...contentFixture.branding, name: 'Updated name' };
    const operations = contentDiff(contentFixture.branding, updated);
    assert.deepEqual(operations, [{ op: 'replace', path: '/name', value: 'Updated name' }]);
    assert.deepEqual(applyContentPatch(contentFixture.branding, operations), updated);
    for (const [before, after] of [
        [[1, 2, 3], [1, 9, 2, 3]], [[1, 2, 3], [1, 3]], [[1, 2], [2, 1]],
        [{ 'a/b': { '~key': 'old' } }, { 'a/b': { '~key': 'new' } }],
        [[{ name: 'one', areas: ['A', 'B'] }], [{ name: 'one', areas: ['A', 'C'] }]],
    ]) assert.deepEqual(applyContentPatch(before, contentDiff(before, after)), after);
    for (const path of ['/__proto__/polluted', '/constructor/prototype/polluted', '/missing/child', '/~bad']) {
        assert.throws(() => applyContentPatch({}, [{ op: 'add', path, value: true }]));
    }
    assert.equal({}.polluted, undefined);
    assert.throws(() => applyContentPatch([], [{ op: 'add', path: '/99', value: true }]));
});

test('migration splits live legacy edits and safely resumes without overwriting section edits or settings', async (t) => {
    const records = new Map(); let settings; let legacyReads = 0;
    const legacy = { data: structuredClone(contentFixture), revision: 7 };
    legacy.data.branding.name = 'Live legacy edit';
    t.mock.method(SiteContent, 'findOne', () => ({ lean: async () => { legacyReads++; return legacy; } }));
    t.mock.method(ContentSection, 'createIndexes', async () => {});
    t.mock.method(ContentSection, 'updateOne', async ({ key }, operation) => {
        if (records.has(key)) return { upsertedCount: 0 };
        records.set(key, structuredClone(operation.$setOnInsert)); return { upsertedCount: 1 };
    });
    t.mock.method(Settings, 'updateOne', async (_filter, operation) => {
        if (settings) return { upsertedCount: 0 };
        settings = structuredClone(operation.$setOnInsert); return { upsertedCount: 1 };
    });
    const count = splitContent(contentFixture).length;
    assert.deepEqual(await migrateContent(migrationFixture, { dryRun: true }), { validated: true, sectionCount: count });
    assert.equal(records.size, 0); assert.equal(legacyReads, 0);
    assert.deepEqual(await migrateContent(migrationFixture), { sectionsInserted: count, settingsInserted: true });
    assert.equal(records.get('branding').value.name, 'Live legacy edit');
    assert.equal(records.get('branding').revision, 7);
    records.get('branding').value.name = 'New section edit'; settings.registrationFee = 999;
    assert.deepEqual(await migrateContent(migrationFixture), { sectionsInserted: 0, settingsInserted: false });
    assert.equal(records.get('branding').value.name, 'New section edit'); assert.equal(settings.registrationFee, 999);
    records.delete('faqs.city');
    assert.equal((await migrateContent(migrationFixture)).sectionsInserted, 1);
    assert.equal(records.get('branding').value.name, 'New section edit');
    await assert.rejects(migrateContent({ ...migrationFixture, content: {} }));
    assert.equal(legacy.data.branding.name, 'Live legacy edit');
});

async function apiFixture(t) {
    const store = mockContent(t);
    t.mock.method(SiteContent, 'findOne', () => { assert.fail('Runtime must not read the legacy whole-site document'); });
    const user = { _id: '507f1f77bcf86cd799439010', role: 'admin', isBlocked: false };
    const profiles = [];
    t.mock.method(Settings, 'findOne', async () => migrationFixture.settings);
    t.mock.method(User, 'findById', async () => user);
    t.mock.method(User, 'findOne', async () => null);
    t.mock.method(User, 'create', async (data) => ({ _id: user._id, ...data, toSafe: () => ({ name: data.name, role: data.role }) }));
    t.mock.method(Tutor, 'create', async (data) => { profiles.push(data); return data; });
    t.mock.method(Tutor, 'countDocuments', async () => 0);
    const query = { populate: () => query, sort: () => query, select: () => query, skip: () => query, limit: () => query, lean: async () => [], then: (resolve, reject) => Promise.resolve([]).then(resolve, reject) };
    t.mock.method(Tutor, 'find', () => query);
    t.mock.method(Requirement, 'countDocuments', async () => 0);
    t.mock.method(Requirement, 'create', async (data) => ({ _id: '507f1f77bcf86cd799439011', ...data }));
    const server = (await createApp()).listen(0, '127.0.0.1'); await once(server, 'listening');
    const saved = { port: config.port, siteUrl: config.siteUrl };
    config.port = server.address().port; config.siteUrl = 'https://content.example';
    t.after(async () => { Object.assign(config, saved); await new Promise((resolve) => server.close(resolve)); });
    const base = `http://127.0.0.1:${config.port}`;
    const headers = () => ({ Authorization: `Bearer ${signToken(user)}`, 'Content-Type': 'application/json' });
    const publish = (key, operations, revision = store.records.get(key)?.revision, authorized = true) => fetch(`${base}/api/admin/content/${key}`, {
        method: 'PATCH', headers: authorized ? headers() : { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision, operations }),
    });
    return { store, user, profiles, base, headers, publish };
}

test('admin index is metadata-only; section patches are authorized and independent with conflict protection', async (t) => {
    const f = await apiFixture(t);
    const index = await (await fetch(f.base + '/api/admin/content', { headers: f.headers() })).json();
    assert.ok(index.sections.length > 20);
    assert.ok(index.sections.every((section) => !('value' in section) && !('data' in section)));
    assert.ok(f.store.reads.every((read) => !read.fields.includes('value')));
    const branding = await (await fetch(f.base + '/api/admin/content/branding', { headers: f.headers() })).json();
    assert.equal(branding.section.value.name, contentFixture.branding.name);
    assert.equal(branding.section.value.catalog, undefined);
    const change = [{ op: 'replace', path: '/name', value: 'Configured Learning' }];
    assert.equal((await f.publish('branding', change, 1, false)).status, 401);
    f.user.role = 'parent'; assert.equal((await f.publish('branding', change)).status, 403); f.user.role = 'admin';
    assert.equal((await f.publish('branding', change, 1)).status, 200);
    assert.equal((await f.publish('branding', change, 1)).status, 409);
    assert.equal((await f.publish('seo', [{ op: 'replace', path: '/title', value: 'New title' }], 1)).status, 200);
    const simultaneous = await Promise.all([
        f.publish('branding', [{ op: 'replace', path: '/tagline', value: 'First tagline' }], 2),
        f.publish('branding', [{ op: 'replace', path: '/tagline', value: 'Second tagline' }], 2),
    ]);
    assert.deepEqual(simultaneous.map((response) => response.status).sort(), [200, 409]);
    assert.ok(f.store.writes.every((write) => ['branding', 'seo'].includes(write.key)));
    assert.equal((await fetch(f.base + '/api/admin/content', { method: 'PUT', headers: f.headers(), body: '{}' })).status, 410);
    const publicPart = await (await fetch(f.base + '/api/content/sections?keys=branding')).json();
    assert.equal(publicPart.sections.length, 1); assert.equal(publicPart.sections[0].key, 'branding');
    assert.ok(JSON.stringify(publicPart).length < JSON.stringify(contentFixture).length / 50);
});

test('patch validation blocks cross-section edits, missing references, removed text keys and unsafe paths', async (t) => {
    const f = await apiFixture(t);
    for (const operations of [
        [{ op: 'add', path: '/__proto__/polluted', value: true }],
        [{ op: 'replace', path: '/catalog/cities', value: [] }],
        [{ op: 'replace', path: '', value: contentFixture }],
        [{ op: 'remove', path: '' }],
    ]) assert.equal((await f.publish('branding', operations)).status, 400);
    assert.equal((await f.publish('catalog.classes', [{ op: 'replace', path: '/0/level', value: 'missing' }])).status, 400);
    assert.equal((await f.publish('catalog.levels', [{ op: 'remove', path: '/0' }])).status, 400);
    assert.equal((await f.publish('images', [{ op: 'replace', path: '/hero/src', value: 'javascript:alert(1)' }])).status, 400);
    assert.equal((await f.publish('defaults', [{ op: 'replace', path: '/guidanceRequirement/board', value: 'missing' }])).status, 400);
    assert.equal((await f.publish('catalog.cities', [{ op: 'add', path: '/0', value: contentFixture.catalog.cities[0] }])).status, 400);
    const group = 'copy.Home.Home', existing = Object.keys(f.store.records.get(group).value)[0];
    assert.equal((await f.publish(group, [{ op: 'remove', path: `/${existing}` }])).status, 400);
    assert.equal((await f.publish(group, [{ op: 'add', path: '/Admin.Admin.105', value: 'Wrong component' }])).status, 400);
    assert.equal((await fetch(f.base + '/api/admin/content/constructor', { headers: f.headers() })).status, 404);
    assert.equal((await fetch(f.base + '/api/content/sections?keys=copy.*')).status, 400);
    assert.equal(f.store.writes.length, 0); assert.equal({}.polluted, undefined);
});

test('scoped catalogue edits update validation, page content and sitemap without replacing unrelated sections', async (t) => {
    const f = await apiFixture(t);
    for (const [key, value] of [
        ['catalog.cities', { slug: 'new-city', name: 'New City', intro: 'New area.', areas: ['New neighbourhood'] }],
        ['catalog.boards', 'New Board'],
        ['catalog.classes', { name: 'New course', level: 'activities' }],
        ['catalog.subjects', { ...contentFixture.catalog.subjects[0], slug: 'robotics', name: 'Robotics', label: 'Robotics tutor', levels: ['activities'] }],
    ]) {
        const length = f.store.records.get(key).value.length;
        assert.equal((await f.publish(key, [{ op: 'add', path: `/${length}`, value }])).status, 200, key);
    }
    const heroKey = Object.keys(contentFixture.copy).find((key) => contentFixture.copy[key] === 'Find your next ');
    await f.publish('copy.Home.Home', [{ op: 'replace', path: `/${heroKey}`, value: 'Discover your next ' }]);
    const response = await fetch(f.base + '/api/auth/register-tutor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'New Tutor', email: 'new@example.test', password: 'Example@123', phone: '9876543210', qualification: 'B.Ed.', subjects: ['Robotics'], levels: ['activities'], boards: ['New Board'], city: 'New City', pincode: '123456' }) });
    assert.equal(response.status, 201, await response.text()); assert.equal(f.profiles[0].city, 'New City');
    assert.equal(f.store.records.get('branding').revision, 1); assert.equal(f.store.records.get('images').revision, 1);
    const home = await fetch(f.base + '/'); assert.equal(home.status, 200); assert.match(await home.text(), /Discover your next/);
    assert.equal((await fetch(f.base + '/home-tuition/new-city/robotics')).status, 200);
    assert.ok((await (await fetch(f.base + '/sitemap.xml')).text()).includes('/home-tuition/new-city/robotics'));
});

test('SSR loads only route sections, keeps concurrent requests isolated and returns 503 on missing content', async () => {
    const run = (name) => {
        const content = structuredClone(contentFixture); content.branding.name = name;
        return render('/contact', { siteUrl: 'https://content.example', fetchJson: async (key) => key.startsWith('/content/sections?') ? sectionResponse(key, content) : { status: 200, body: migrationFixture.settings } });
    };
    const [first, second] = await Promise.all([run('First Brand'), run('Second Brand')]);
    assert.ok(first.head.includes('First Brand')); assert.ok(!first.head.includes('Second Brand'));
    assert.ok(second.head.includes('Second Brand'));
    const key = sectionQueryPath(contentSectionsForUrl('/contact'));
    assert.ok(first.data[key].sections.some((section) => section.key === 'copy.Static.Contact'));
    assert.ok(!first.data[key].sections.some((section) => section.key.startsWith('copy.Admin.') || section.key === 'copy.Home.Home'));
    assert.ok(!Object.values(first.data).some((value) => 'content' in value));
    const unavailable = await render('/', { siteUrl: 'https://content.example', fetchJson: async () => ({ status: 503 }) });
    assert.equal(unavailable.status, 503); assert.match(unavailable.head, /noindex/);
});
