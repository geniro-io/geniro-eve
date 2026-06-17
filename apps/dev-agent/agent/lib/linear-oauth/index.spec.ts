import { describe, expect, it } from 'vitest';

import { principalKeyFor } from './index.ts';

describe('principalKeyFor', () => {
  it('keys an app principal as "app"', () => {
    expect(principalKeyFor({ type: 'app' })).toBe('app');
  });

  it("keys a user principal by issuer and id (matching Eve's cache key)", () => {
    expect(
      principalKeyFor({ type: 'user', id: 'me', issuer: 'local-dev' }),
    ).toBe('user:local-dev:me');
  });
});
