/**
 * Self-hosted Linear MCP OAuth (no Vercel Connect): persistent token store and
 * shared types. The OAuth protocol itself (discovery, DCR, PKCE, exchange,
 * refresh) is delegated to `@modelcontextprotocol/sdk/client/auth`; the flow is
 * wired into the connection in `agent/connections/linear.ts` via
 * `defineInteractiveAuthorization`.
 */
export * from './single-flight.ts';
export * from './store.ts';
export * from './types.ts';

/**
 * Minimal structural view of Eve's `ConnectionPrincipal` (the full type lives in
 * Eve's internal `#runtime/connections` and isn't part of the public surface).
 */
type ConnectionPrincipalLike =
  | { readonly type: 'app' }
  | { readonly type: 'user'; readonly id: string; readonly issuer: string };

/**
 * Key tokens by principal the same way Eve keys its per-step cache
 * (`user:<issuer>:<id>`), so a re-auth for the same user reuses the slot.
 */
export const principalKeyFor = (principal: ConnectionPrincipalLike): string =>
  principal.type === 'app' ? 'app' : `user:${principal.issuer}:${principal.id}`;
