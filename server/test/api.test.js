import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jwt from 'jsonwebtoken';

const secret = 'test-secret';
const tempDir = mkdtempSync(join(tmpdir(), 'ai-capsule-'));
let child;
let base;

function freePort() {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}

async function call(method, path, token, body) {
  const res = await fetch(`${base}/api/capsules${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Cookie: `token=${token}` } : {}),
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const sign = (id, options = { expiresIn: '1h' }, key = secret) => jwt.sign({ id }, key, options);
const valid = { project_name: 'P', prompt_title: 'T', prompt_text: 'Do X' };

before(async () => {
  const port = await freePort();
  base = `http://localhost:${port}`;
  child = spawn(process.execPath, ['index.js'], {
    cwd: join(import.meta.dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      JWT_SECRET: secret,
      DATABASE_PATH: join(tempDir, 'test.sqlite'),
    },
    stdio: 'ignore',
  });
  await waitForHealth();
});

after(async () => {
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await exited;
  rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

describe('health', () => {
  it('returns 200 and { status: "ok" }', async () => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });
});

describe('authentication', () => {
  it('rejects a request with no cookie', async () => {
    const res = await call('GET', '');
    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { error: 'Unauthorized' });
  });

  it('rejects a fake token', async () => {
    const res = await call('GET', '', 'fake-token-123');
    assert.equal(res.status, 401);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const res = await call('GET', '', sign('user-a', { expiresIn: '1h' }, 'other-secret'));
    assert.equal(res.status, 401);
  });

  it('rejects an expired token', async () => {
    const res = await call('GET', '', sign('user-a', { expiresIn: -10 }));
    assert.equal(res.status, 401);
  });

  it('rejects a token with no id', async () => {
    const res = await call('GET', '', jwt.sign({ foo: 1 }, secret));
    assert.equal(res.status, 401);
  });

  it('rejects an unsigned alg none token', async () => {
    const res = await call('GET', '', 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpZCI6InVzZXItYSJ9.');
    assert.equal(res.status, 401);
  });

  it('rejects unauthenticated writes', async () => {
    assert.equal((await call('POST', '', null, valid)).status, 401);
    assert.equal((await call('PUT', '/1', null, valid)).status, 401);
    assert.equal((await call('DELETE', '/1')).status, 401);
  });
});

describe('capsule crud and ownership', () => {
  const tokenA = sign('user-a');
  const tokenB = sign('user-b');
  let id;

  it('rejects missing required fields on POST', async () => {
    const res = await call('POST', '', tokenA, { project_name: 'P', prompt_title: '   ' });
    assert.equal(res.status, 400);
  });

  it('rejects malformed JSON with a JSON error', async () => {
    const res = await call('POST', '', tokenA, '{"project_name":"P');
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Invalid JSON body' });
  });

  it('creates a capsule owned by the token user and ignores body user_id', async () => {
    const res = await call('POST', '', tokenA, { ...valid, user_id: 'user-b', reviewed: true });
    assert.equal(res.status, 201);
    assert.equal(res.body.user_id, 'user-a');
    assert.equal(res.body.reviewed, 1);
    assert.equal(res.body.improved, 0);
    id = res.body.id;
  });

  it("lists only the caller's capsules", async () => {
    const a = await call('GET', '', tokenA);
    const b = await call('GET', '', tokenB);
    assert.equal(a.body.length, 1);
    assert.equal(a.body[0].id, id);
    assert.equal(b.body.length, 0);
  });

  it('blocks another user from updating a capsule', async () => {
    const res = await call('PUT', `/${id}`, tokenB, { ...valid, project_name: 'hacked' });
    assert.equal(res.status, 404);
    const a = await call('GET', '', tokenA);
    assert.equal(a.body[0].project_name, 'P');
  });

  it('blocks another user from deleting a capsule', async () => {
    const res = await call('DELETE', `/${id}`, tokenB);
    assert.equal(res.status, 404);
    const a = await call('GET', '', tokenA);
    assert.equal(a.body.length, 1);
  });

  it('rejects missing required fields on PUT', async () => {
    const res = await call('PUT', `/${id}`, tokenA, { project_name: 'P' });
    assert.equal(res.status, 400);
  });

  it('lets the owner update and keeps ownership', async () => {
    const res = await call('PUT', `/${id}`, tokenA, { ...valid, project_name: 'P2', user_id: 'user-b' });
    assert.equal(res.status, 200);
    assert.equal(res.body.project_name, 'P2');
    assert.equal(res.body.user_id, 'user-a');
  });

  it('returns 404 when updating a missing capsule', async () => {
    const res = await call('PUT', '/99999', tokenA, valid);
    assert.equal(res.status, 404);
  });

  it('lets the owner delete, then returns 404', async () => {
    assert.equal((await call('DELETE', `/${id}`, tokenA)).status, 204);
    assert.equal((await call('DELETE', `/${id}`, tokenA)).status, 404);
    assert.equal((await call('GET', '', tokenA)).body.length, 0);
  });
});
