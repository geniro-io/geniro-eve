import { afterEach, describe, expect, it, vi } from 'vitest';

const { spawnMock } = vi.hoisted(() => ({ spawnMock: vi.fn() }));
vi.mock('node:child_process', () => ({ spawn: spawnMock }));

import { isLoopbackUrl, openInBrowser, parseWebUrl } from './index.ts';

const childStub = () => ({ on: vi.fn(), unref: vi.fn() });

describe('parseWebUrl', () => {
  it('accepts http and https (and trims)', () => {
    expect(parseWebUrl('https://mcp.linear.app/authorize?x=1')?.protocol).toBe(
      'https:',
    );
    expect(parseWebUrl('  http://localhost:3000/cb  ')?.protocol).toBe('http:');
  });

  it('rejects non-web schemes and garbage', () => {
    expect(parseWebUrl('ftp://example.com')).toBeNull();
    expect(parseWebUrl('file:///etc/passwd')).toBeNull();
    expect(parseWebUrl('not a url')).toBeNull();
  });
});

describe('isLoopbackUrl', () => {
  it('is true for loopback hosts', () => {
    for (const u of [
      'http://localhost:3000/cb',
      'http://127.0.0.1:3000/cb',
      'http://[::1]:3000/cb',
      'http://app.localhost/cb',
    ]) {
      expect(isLoopbackUrl(new URL(u))).toBe(true);
    }
  });

  it('is false for public hosts', () => {
    expect(isLoopbackUrl(new URL('https://mcp.linear.app/mcp'))).toBe(false);
    expect(isLoopbackUrl(new URL('https://my-agent.vercel.app/cb'))).toBe(
      false,
    );
  });
});

describe('openInBrowser', () => {
  afterEach(() => {
    spawnMock.mockReset();
  });

  it('spawns the OS opener for a valid web URL', () => {
    spawnMock.mockReturnValue(childStub());
    openInBrowser('https://mcp.linear.app/authorize?code_challenge=abc&x=1');
    expect(spawnMock).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a non-web URL', () => {
    spawnMock.mockReturnValue(childStub());
    openInBrowser('not-a-url');
    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('never throws when spawning fails', () => {
    spawnMock.mockImplementation(() => {
      throw new Error('spawn ENOENT');
    });
    expect(() => openInBrowser('https://example.com')).not.toThrow();
  });
});
