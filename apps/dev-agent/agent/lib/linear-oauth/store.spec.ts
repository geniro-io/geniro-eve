import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createOAuthStore, type OAuthStore } from './store.ts';
import type { StoredCredential } from './types.ts';

const CREDENTIAL: StoredCredential = {
  accessToken: 'at',
  refreshToken: 'rt',
  expiresAt: 123,
  clientId: 'cid',
  clientSecret: null,
  authorizationServerUrl: 'https://mcp.linear.app',
  resource: 'https://mcp.linear.app/mcp',
};

describe('createOAuthStore', () => {
  let dir: string;
  let store: OAuthStore;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'linear-oauth-'));
    store = createOAuthStore(join(dir, 'creds.json'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('returns null for a missing file', async () => {
    expect(await store.getCredential('user:local-dev:me')).toBeNull();
    expect(await store.getClient('http://localhost:3000/cb')).toBeNull();
  });

  it('round-trips a credential', async () => {
    await store.setCredential('user:local-dev:me', CREDENTIAL);
    expect(await store.getCredential('user:local-dev:me')).toEqual(CREDENTIAL);
  });

  it('deletes a credential (and is a no-op when absent)', async () => {
    await store.deleteCredential('user:local-dev:me'); // absent → no throw
    await store.setCredential('user:local-dev:me', CREDENTIAL);
    await store.deleteCredential('user:local-dev:me');
    expect(await store.getCredential('user:local-dev:me')).toBeNull();
  });

  it('round-trips a client registration', async () => {
    await store.setClient('http://localhost:3000/cb', {
      clientId: 'dyn',
      clientSecret: null,
    });
    expect(await store.getClient('http://localhost:3000/cb')).toEqual({
      clientId: 'dyn',
      clientSecret: null,
    });
  });

  it('keeps clients and credentials independent across writes', async () => {
    await store.setClient('http://localhost:3000/cb', {
      clientId: 'dyn',
      clientSecret: null,
    });
    await store.setCredential('user:local-dev:me', CREDENTIAL);
    expect(await store.getClient('http://localhost:3000/cb')).not.toBeNull();
    expect(await store.getCredential('user:local-dev:me')).toEqual(CREDENTIAL);
  });
});
