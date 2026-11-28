import '../test-support/env.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import { Settings, User } from '../src/models/index.js';
import { signToken } from '../src/middleware/auth.js';

test('admins can configure and clear the public group link; retired messaging endpoints return 404', async (t) => {
  const user = { _id: '507f1f77bcf86cd799439010', role: 'admin', isBlocked: false };
  const settings = {
    registrationFee: 300, upiId: 'example@upi', upiName: 'Tutor Setu',
    supportPhone: '', supportEmail: '', whatsappGroupUrl: '',
    save: async () => {},
  };
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(Settings, 'findOne', async () => settings);
  const server = (await createApp()).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const headers = { Authorization: `Bearer ${signToken(user)}`, 'Content-Type': 'application/json' };
  const save = (whatsappGroupUrl, auth = headers) => fetch(`${base}/admin/settings`, {
    method: 'PUT', headers: auth, body: JSON.stringify({ ...settings, whatsappGroupUrl }),
  });
  const readPublic = async () => (await fetch(`${base}/payments/settings`)).json();

  assert.equal((await save('https://chat.whatsapp.com/ExampleGroup', { 'Content-Type': 'application/json' })).status, 401);
  user.role = 'parent';
  assert.equal((await save('https://chat.whatsapp.com/ExampleGroup')).status, 403);
  user.role = 'admin';
  for (const invalid of ['javascript:alert(1)', 'http://chat.whatsapp.com/group', 'https://wa.me/919000000000', 'https://chat.whatsapp.com.evil.test/group', 'https://user@chat.whatsapp.com/group', 'https://chat.whatsapp.com/']) {
    assert.equal((await save(invalid)).status, 400, invalid);
    assert.equal((await readPublic()).whatsappGroupUrl, '');
  }
  const group = 'https://chat.whatsapp.com/ExampleGroup?mode=gi_t';
  assert.equal((await save(group)).status, 200);
  assert.equal((await readPublic()).whatsappGroupUrl, group);
  const admin = await (await fetch(`${base}/admin/settings`, { headers })).json();
  assert.equal(admin.settings.whatsappGroupUrl, group);
  assert.equal(admin.whatsapp, undefined);
  assert.equal((await save('')).status, 200);
  assert.equal((await readPublic()).whatsappGroupUrl, '');

  for (const [path, method] of [['/whatsapp/webhook', 'GET'], ['/whatsapp/webhook', 'POST'], ['/admin/whatsapp', 'GET'], ['/admin/whatsapp/507f1f77bcf86cd799439011/retry', 'POST']]) {
    assert.equal((await fetch(base + path, { method, headers })).status, 404, path);
  }
});
