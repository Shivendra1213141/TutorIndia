import { environmentFixture } from '../test-support/env.js';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { buildConfig } from '../src/config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const fixture = (overrides = {}) => ({ ...environmentFixture, NODE_ENV: 'test', ...overrides });

test('GCS accepts ADC, key-file or paired inline credentials and rejects unsafe lifetimes', () => {
  const disabled = fixture();
  for (const key of Object.keys(disabled)) if (key.startsWith('GCS_')) delete disabled[key];
  assert.equal(buildConfig(disabled).gcs.bucket, undefined);
  assert.throws(() => buildConfig({ ...disabled, GCS_BUCKET: 'private-bucket' }), /GCS_UPLOAD_URL_TTL_SECONDS/);
  const result = buildConfig(fixture({ GCS_BUCKET: 'private-bucket', GCS_KEY_FILE: '.secrets/key.json' }));
  assert.equal(result.gcs.keyFile, path.resolve(root, '.secrets/key.json'));
  const inline = buildConfig(fixture({ GCS_CLIENT_EMAIL: 'test@example.test', GCS_PRIVATE_KEY: 'line1\\nline2' }));
  assert.equal(inline.gcs.privateKey, 'line1\nline2');
  for (const change of [{ GCS_CLIENT_EMAIL: 'test@example.test' }, { GCS_PRIVATE_KEY: 'private-data' }, { GCS_UPLOAD_URL_TTL_SECONDS: '0' }, { GCS_READ_URL_TTL_SECONDS: '999999' }, { GCS_MAX_UPLOAD_BYTES: '-1' }]) {
    assert.throws(() => buildConfig(fixture(change)), /GCS_/);
  }
});

test('configuration uses supplied environment values and resolves deployment paths', () => {
  const result = buildConfig(fixture({ PORT: '6201', ADMIN_EMAIL: 'ADMIN@example.test', CLIENT_ORIGIN: 'http://localhost:6200, https://example.test', CLIENT_DIST: '../custom-client', SSR_ENTRY: '../custom-ssr/render.js', SITE_URL: 'https://example.test///' }));
  assert.equal(result.port, 6201);
  assert.equal(result.admin.email, 'admin@example.test');
  assert.equal(result.clientOrigin, 'http://localhost:6200,https://example.test');
  assert.equal(result.clientDist, path.resolve(root, '../custom-client'));
  assert.equal(result.ssrEntry, path.resolve(root, '../custom-ssr/render.js'));
  assert.equal(result.siteUrl, 'https://example.test');
});

test('missing required settings fail with variable names instead of silently using defaults', () => {
  for (const key of ['PORT', 'MONGO_URI', 'JWT_SECRET', 'CLIENT_ORIGIN', 'CLIENT_DIST', 'SSR_ENTRY', 'ADMIN_PASSWORD']) {
    const source = fixture();
    delete source[key];
    assert.throws(() => buildConfig(source), (error) => error.message.includes(key) && error.message.includes('server/.env'));
  }
});

test('invalid ports are rejected and business data is absent from environment config', () => {
  for (const PORT of ['0', '65536', '-1', '12.5', '', 'Infinity']) assert.throws(() => buildConfig(fixture({ PORT })), /PORT/);
  assert.equal(buildConfig(fixture()).defaults, undefined);
  const result = buildConfig(fixture({ SITE_URL: '' }));
  assert.equal(result.siteUrl, '');
  assert.equal(result.whatsapp, undefined);
});

test('production rejects placeholder secrets and errors do not disclose supplied values', () => {
  for (const JWT_SECRET of ['short', 'change-this-secret-in-production', 'replace-with-a-long-random-secret-value']) {
    assert.throws(() => buildConfig(fixture({ NODE_ENV: 'production', JWT_SECRET })), /JWT_SECRET/);
  }
  const secure = 'a1b2c3d4'.repeat(8);
  assert.equal(buildConfig(fixture({ NODE_ENV: 'production', JWT_SECRET: secure })).jwtSecret, secure);
  const sensitive = 'secret-value-that-must-not-appear-in-errors';
  assert.throws(() => buildConfig(fixture({ PORT: sensitive })), (error) => error.message.includes('PORT') && !error.message.includes(sensitive));
  const password = ' leading-and-trailing-spaces ';
  assert.equal(buildConfig(fixture({ ADMIN_PASSWORD: password })).admin.password, password);
});
