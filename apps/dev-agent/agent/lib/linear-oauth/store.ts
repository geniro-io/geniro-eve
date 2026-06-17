import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import type { ClientRegistration, StoredCredential } from './types.ts';

/**
 * Default credential location — outside the repo, in the user's home dir, the
 * same model Claude Code uses for its own credentials. Survives `eve dev`
 * restarts; never committed. Swap for a database when deploying.
 */
export const DEFAULT_STORE_PATH = join(
  homedir(),
  '.geniro-eve',
  'linear-oauth.json',
);

interface StoreShape {
  /** Dynamically-registered clients, keyed by redirect URI. */
  readonly clients: Record<string, ClientRegistration>;
  /** Credentials, keyed by connection principal key (`user:<issuer>:<id>`). */
  readonly credentials: Record<string, StoredCredential>;
}

const EMPTY: StoreShape = { clients: {}, credentials: {} };

export interface OAuthStore {
  getClient(redirectUri: string): Promise<ClientRegistration | null>;
  setClient(redirectUri: string, client: ClientRegistration): Promise<void>;
  getCredential(principalKey: string): Promise<StoredCredential | null>;
  setCredential(
    principalKey: string,
    credential: StoredCredential,
  ): Promise<void>;
  deleteCredential(principalKey: string): Promise<void>;
}

/**
 * A JSON-file credential store. Reads are tolerant of a missing file; writes
 * create the parent directory and persist atomically enough for single-process
 * dev use (read-modify-write).
 */
export const createOAuthStore = (
  filePath: string = DEFAULT_STORE_PATH,
): OAuthStore => {
  const read = async (): Promise<StoreShape> => {
    try {
      const raw = await readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreShape>;
      return {
        clients: parsed.clients ?? {},
        credentials: parsed.credentials ?? {},
      };
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return EMPTY;
      }
      throw error;
    }
  };

  const write = async (next: StoreShape): Promise<void> => {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, `${JSON.stringify(next, null, 2)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
  };

  return {
    async getClient(redirectUri) {
      const store = await read();
      return store.clients[redirectUri] ?? null;
    },
    async setClient(redirectUri, client) {
      const store = await read();
      await write({
        ...store,
        clients: { ...store.clients, [redirectUri]: client },
      });
    },
    async getCredential(principalKey) {
      const store = await read();
      return store.credentials[principalKey] ?? null;
    },
    async setCredential(principalKey, credential) {
      const store = await read();
      await write({
        ...store,
        credentials: { ...store.credentials, [principalKey]: credential },
      });
    },
    async deleteCredential(principalKey) {
      const store = await read();
      if (!(principalKey in store.credentials)) {
        return;
      }
      const credentials = { ...store.credentials };
      delete credentials[principalKey];
      await write({ ...store, credentials });
    },
  };
};
