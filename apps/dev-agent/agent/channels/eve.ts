import { type AuthFn, localDev, vercelOidc } from 'eve/channels/auth';
import { eveChannel } from 'eve/channels/eve';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const isLoopback = (request: Request): boolean => {
  try {
    const { hostname } = new URL(request.url);
    return (
      LOOPBACK_HOSTS.has(hostname) ||
      hostname.endsWith('.localhost') ||
      hostname.startsWith('127.')
    );
  } catch {
    return false;
  }
};

/**
 * Local development: present a stable **user** principal for loopback requests.
 *
 * Interactive connection OAuth (Linear, see `agent/connections/linear.ts`) is
 * user-scoped — Eve refuses to start the consent flow unless the session has an
 * authenticated `user` principal, and the built-in `localDev()` authenticates a
 * `local-dev` principal, not a `user`. This loopback-only entry supplies one so
 * the sign-in flow can run locally. Production traffic isn't loopback, so it
 * falls through to `vercelOidc()`; swap in your real policy before shipping.
 */
function loopbackUser(): AuthFn<Request> {
  return (request) => {
    if (!isLoopback(request)) {
      return null;
    }
    return {
      attributes: {},
      authenticator: 'local-dev',
      issuer: 'local-dev',
      principalId: 'local-dev-user',
      principalType: 'user',
    };
  };
}

export default eveChannel({
  auth: [loopbackUser(), localDev(), vercelOidc()],
});
