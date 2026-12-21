import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient } from '../lib/api/client';
import { demoRole, demoRoles } from '../lib/demo';

test('only the four explicit classroom usernames match a demo role', () => {
  assert.equal(demoRole('admin'), undefined);
  assert.equal(demoRole(' demo.teacher ')?.label, 'Instructor');
  assert.equal(new Set(demoRoles.map((r) => r.username)).size, 4);
});
test('file, session and JSON calls stay in the selected environment', async () => {
  const paths: string[] = [];
  const mock = async (url: RequestInfo | URL) => {
    paths.push(String(url));
    return Response.json({ user: { id: 'example', role: 'STUDENT' }, accessToken: 'sample' });
  };
  for (const demo of [true, false]) {
    const client = new ApiClient(mock, demo);
    await client.refresh();
    await client.get('/me');
    await client.file('/document');
    const root = demo ? '/demo-api/v1' : '/api/v1';
    assert.deepEqual(paths.splice(0), [root + '/auth/refresh', root + '/me', root + '/document']);
  }
});
