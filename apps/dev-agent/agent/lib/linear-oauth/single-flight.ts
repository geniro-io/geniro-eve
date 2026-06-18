/**
 * Per-key single-flight: run an async `factory` at most once per `key`, handing
 * the same in-flight (or already-resolved) promise to every concurrent and
 * subsequent caller for that key.
 *
 * Used to make the OAuth code→token exchange idempotent: Eve can invoke
 * `completeAuthorization` more than once for a single sign-in (several tool calls
 * park on one auth flow, then each resumes and calls it with the SAME single-use
 * code). Re-exchanging a used code makes the server treat it as a replay and
 * revoke the just-issued grant. Keying the exchange by the flow's `state` ensures
 * the code is exchanged exactly once.
 *
 * A successful result is cached for the process lifetime — keys here are one-time
 * OAuth flow ids, so the map stays small (swap for a TTL/DB store when deploying).
 * A failed factory is evicted so a genuine transient error can be retried.
 */
export const createKeyedSingleFlight = <T>(): ((
  key: string,
  factory: () => Promise<T>,
) => Promise<T>) => {
  const inFlight = new Map<string, Promise<T>>();
  return (key, factory) => {
    const existing = inFlight.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const promise = factory();
    inFlight.set(key, promise);
    promise.catch(() => {
      inFlight.delete(key);
    });
    return promise;
  };
};
