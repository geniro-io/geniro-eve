import { randomUUID } from 'node:crypto';

import {
  discoverOAuthServerInfo,
  exchangeAuthorization,
  refreshAuthorization,
  registerClient,
  startAuthorization,
} from '@modelcontextprotocol/sdk/client/auth.js';
import {
  ConnectionAuthorizationFailedError,
  ConnectionAuthorizationRequiredError,
  defineInteractiveAuthorization,
  defineMcpClientConnection,
} from 'eve/connections';

import {
  type AuthorizeFlowState,
  createKeyedSingleFlight,
  createOAuthStore,
  principalKeyFor,
  type StoredCredential,
} from '#agent/lib/linear-oauth';
import { isLoopbackUrl, openInBrowser, parseWebUrl } from '#agent/lib/open-url';

/**
 * Linear connection — registered as `linear` (name derived from this filename).
 *
 * Wires Linear's hosted MCP server in so the manager can gather full business
 * context for a task: the issue itself plus its parent/epic, project, milestone,
 * sibling and in-progress issues, and linked/blocking issues.
 *
 * Auth is **self-hosted interactive OAuth** (no Vercel Connect): Linear's MCP
 * endpoint is itself an OAuth 2.1 server with Dynamic Client Registration and
 * PKCE, so the agent signs in the same way Claude Code does — register a public
 * client on first use, send the user to a consent URL, exchange the code, and
 * refresh — with no statically registered app and no personal API token. (One
 * Linear-specific quirk: we must NOT send the RFC 8707 `resource` indicator, or
 * Linear issues dead tokens — see the note on the authorize call below.) The
 * OAuth protocol is driven by the official MCP SDK
 * (`@modelcontextprotocol/sdk/client/auth`); this file is just the adapter that
 * plugs it into Eve's `defineInteractiveAuthorization` and persists tokens.
 *
 * Eve mints the callback URL, parks the turn on its own webhook, and resumes
 * once Linear redirects back. The model never sees the URL or the token; it
 * discovers tools via `connection__search` and calls them as
 * `connection__linear__<tool>`. Tokens persist in `~/.geniro-eve/`, so a
 * sign-in survives `eve dev` restarts. Interactive OAuth is user-scoped, so the
 * session must carry a `user` principal (see `agent/channels/eve.ts`).
 */
const LINEAR_MCP_URL = 'https://mcp.linear.app/mcp';

/** Scopes requested from Linear (`write` is used only with explicit approval). */
const LINEAR_SCOPE = 'read write';

/** Refresh a token this long before its advertised expiry. */
const EXPIRY_SKEW_MS = 60_000;

const store = createOAuthStore();

/**
 * Dedupes the code→token exchange per auth flow (keyed by `state`). Eve can call
 * `completeAuthorization` more than once for a single sign-in (multiple tool calls
 * park on one flow, then each resumes). The authorization code is single-use, and
 * re-exchanging it makes Linear treat it as a replay and REVOKE the just-issued
 * grant ("Authorization code already used"). This guarantees one exchange per flow.
 */
const completeFlight = createKeyedSingleFlight<{
  token: string;
  expiresAt?: number;
}>();

const expiresAtFrom = (expiresIn: number | undefined): number | null =>
  typeof expiresIn === 'number' ? Date.now() + expiresIn * 1000 : null;

export default defineMcpClientConnection({
  url: LINEAR_MCP_URL,
  description:
    'Linear workspace: issues, sub-issues, projects, milestones/cycles, labels, ' +
    'and comment threads. Use it to gather the full business context around a ' +
    'task — the issue plus its parent/epic, project, milestone, sibling and ' +
    'in-progress issues, and linked/blocking issues. Only post comments or change ' +
    'issue state when the user has explicitly authorized it.',
  auth: defineInteractiveAuthorization<AuthorizeFlowState>({
    async getToken({ principal }) {
      const key = principalKeyFor(principal);
      const credential = await store.getCredential(key);
      if (credential === null) {
        throw new ConnectionAuthorizationRequiredError('linear');
      }

      const fresh =
        credential.expiresAt === null ||
        credential.expiresAt - EXPIRY_SKEW_MS > Date.now();
      if (fresh) {
        return {
          token: credential.accessToken,
          expiresAt: credential.expiresAt ?? undefined,
        };
      }
      if (credential.refreshToken === null) {
        throw new ConnectionAuthorizationRequiredError('linear');
      }

      const refreshed = await refreshAuthorization(
        credential.authorizationServerUrl,
        {
          clientInformation: {
            client_id: credential.clientId,
            client_secret: credential.clientSecret ?? undefined,
          },
          refreshToken: credential.refreshToken,
          // No `resource` — see the note on the authorize call below.
        },
      ).catch(() => null);
      if (refreshed === null) {
        // Refresh failed (commonly `invalid_grant` — the grant was revoked or
        // expired). Drop the dead credential and start a fresh sign-in instead
        // of surfacing a raw OAuth error to the model.
        await store.deleteCredential(key);
        throw new ConnectionAuthorizationRequiredError('linear');
      }
      const next: StoredCredential = {
        ...credential,
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token ?? credential.refreshToken,
        expiresAt: expiresAtFrom(refreshed.expires_in),
      };
      await store.setCredential(key, next);
      return {
        token: next.accessToken,
        expiresAt: next.expiresAt ?? undefined,
      };
    },

    async startAuthorization({ connection, callbackUrl }) {
      const info = await discoverOAuthServerInfo(connection.url);
      const { authorizationServerUrl, authorizationServerMetadata } = info;

      let client = await store.getClient(callbackUrl);
      if (client === null) {
        const registered = await registerClient(authorizationServerUrl, {
          metadata: authorizationServerMetadata,
          scope: LINEAR_SCOPE,
          clientMetadata: {
            client_name: 'Geniro Eve dev-agent',
            redirect_uris: [callbackUrl],
            grant_types: ['authorization_code', 'refresh_token'],
            response_types: ['code'],
            // Public client + PKCE — the correct shape for a native/CLI app that
            // can't keep a secret (Linear allows `none`).
            token_endpoint_auth_method: 'none',
            scope: LINEAR_SCOPE,
          },
        });
        client = {
          clientId: registered.client_id,
          clientSecret: registered.client_secret ?? null,
        };
        await store.setClient(callbackUrl, client);
      }

      const state = randomUUID();
      const { authorizationUrl, codeVerifier } = await startAuthorization(
        authorizationServerUrl,
        {
          metadata: authorizationServerMetadata,
          clientInformation: {
            client_id: client.clientId,
            client_secret: client.clientSecret ?? undefined,
          },
          redirectUrl: callbackUrl,
          scope: LINEAR_SCOPE,
          state,
          // NB: we deliberately DON'T pass `resource` (RFC 8707). Linear's MCP
          // server is currently buggy with the resource indicator: when the
          // authorize/token requests carry `resource`, it issues an access token
          // that its own resource server immediately rejects as `invalid_token`
          // (and revokes the grant, so refresh returns `invalid_grant`). Omitting
          // `resource` yields a working token — verified directly against
          // https://mcp.linear.app/mcp. This is why newer OAuth clients regressed
          // here (they started sending `resource` per the MCP spec). Re-add it if
          // Linear fixes their audience handling.
        },
      );

      // Local-dev convenience: the dev TUI prints this (long) authorize URL as
      // plain, wrapped text that can't be clicked. When the callback is loopback
      // (i.e. `eve dev` is running on this machine), open it in the browser so
      // the user doesn't have to. Skipped once deployed (public callback host).
      const callback = parseWebUrl(callbackUrl);
      if (callback !== null && isLoopbackUrl(callback)) {
        openInBrowser(authorizationUrl.toString());
      }

      return {
        challenge: {
          url: authorizationUrl.toString(),
          displayName: 'Linear',
          instructions:
            'Opening your browser to connect your Linear workspace. ' +
            "If it doesn't open, copy the link.",
        },
        resume: {
          state,
          codeVerifier,
          clientId: client.clientId,
          clientSecret: client.clientSecret,
          redirectUri: callbackUrl,
          authorizationServerUrl,
        },
      };
    },

    async completeAuthorization({ principal, resume, callback }) {
      if (resume === undefined) {
        throw new ConnectionAuthorizationFailedError('linear', {
          reason: 'missing_state',
          retryable: false,
        });
      }
      if (typeof callback.params.error === 'string') {
        throw new ConnectionAuthorizationFailedError('linear', {
          reason: callback.params.error,
          retryable: false,
        });
      }
      if (callback.params.state !== resume.state) {
        throw new ConnectionAuthorizationFailedError('linear', {
          reason: 'state_mismatch',
          retryable: false,
        });
      }
      const code = callback.params.code;
      if (typeof code !== 'string' || code.length === 0) {
        throw new ConnectionAuthorizationFailedError('linear', {
          reason: 'missing_code',
          retryable: false,
        });
      }

      const key = principalKeyFor(principal);
      // Exchange the single-use code at most once per flow (see `completeFlight`).
      // A duplicate `completeAuthorization` for the same sign-in reuses this result
      // instead of re-exchanging the code and getting the grant revoked.
      return await completeFlight(resume.state, async () => {
        const tokens = await exchangeAuthorization(
          resume.authorizationServerUrl,
          {
            clientInformation: {
              client_id: resume.clientId,
              client_secret: resume.clientSecret ?? undefined,
            },
            authorizationCode: code,
            codeVerifier: resume.codeVerifier,
            redirectUri: resume.redirectUri,
            // No `resource` — see the note on the authorize call above.
          },
        );

        const credential: StoredCredential = {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token ?? null,
          expiresAt: expiresAtFrom(tokens.expires_in),
          clientId: resume.clientId,
          clientSecret: resume.clientSecret,
          authorizationServerUrl: resume.authorizationServerUrl,
        };
        await store.setCredential(key, credential);
        return {
          token: tokens.access_token,
          expiresAt: credential.expiresAt ?? undefined,
        };
      });
    },
  }),
});
