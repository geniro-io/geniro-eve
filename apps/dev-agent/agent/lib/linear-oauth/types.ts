/**
 * Types for the self-hosted Linear MCP OAuth flow (no Vercel Connect).
 *
 * The OAuth mechanics (discovery, Dynamic Client Registration, PKCE, token
 * exchange and refresh) come from the official MCP SDK
 * (`@modelcontextprotocol/sdk/client/auth`). These types cover only what we
 * persist and carry across the durable park.
 */

/** A dynamically (or statically) registered OAuth client. */
export interface ClientRegistration {
  readonly clientId: string;
  /** `null` for public clients (`token_endpoint_auth_method: "none"`). */
  readonly clientSecret: string | null;
}

/**
 * What gets persisted per principal: the tokens plus everything needed to
 * refresh them later (client identity, the authorization server, and the
 * target resource).
 */
export interface StoredCredential {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  /** Absolute expiry in ms since epoch, or `null` when the server omits it. */
  readonly expiresAt: number | null;
  readonly clientId: string;
  readonly clientSecret: string | null;
  readonly authorizationServerUrl: string;
  readonly resource: string;
}

/**
 * State carried from `startAuthorization` to `completeAuthorization` across the
 * durable park. Must be JSON-serializable (Eve journals it).
 */
export type AuthorizeFlowState = {
  readonly state: string;
  readonly codeVerifier: string;
  readonly clientId: string;
  readonly clientSecret: string | null;
  readonly redirectUri: string;
  readonly authorizationServerUrl: string;
  readonly resource: string;
};
