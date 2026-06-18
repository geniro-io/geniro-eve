import { spawn } from 'node:child_process';

/**
 * Open a URL in the user's default browser, for local-dev convenience.
 *
 * Mirrors Eve's own `setup/primitives/open-url` helper (kept in-repo rather than
 * imported from Eve internals, which aren't a public export). Used by the Linear
 * connection so the OAuth flow doesn't depend on clicking the (long, wrapped,
 * non-hyperlinked) authorize URL the dev TUI prints as plain text.
 *
 * Best-effort by design: spawns detached with `spawn` (an args array, so URL
 * query chars like `&` are passed literally, never shell-interpreted) and
 * swallows every failure — a missing browser or a headless host must never
 * break the auth flow.
 */

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

interface OpenCommand {
  readonly command: string;
  readonly args: readonly string[];
}

const osOpenCommand = (url: string): OpenCommand => {
  switch (process.platform) {
    case 'darwin':
      return { command: 'open', args: [url] };
    case 'win32':
      return { command: 'cmd', args: ['/c', 'start', '', url] };
    default:
      return { command: 'xdg-open', args: [url] };
  }
};

/** Parse a string into an `http(s)` URL, or `null` if it isn't one. */
export const parseWebUrl = (value: string): URL | null => {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

/**
 * Whether `url` points at the local machine. Used to gate browser-opening to
 * local dev: the OAuth callback is loopback in dev and a public domain once
 * deployed, where spawning a browser server-side makes no sense.
 */
export const isLoopbackUrl = (url: URL): boolean =>
  LOOPBACK_HOSTS.has(url.hostname) ||
  url.hostname.endsWith('.localhost') ||
  url.hostname.startsWith('127.');

/** Open `target` in the default browser. No-op for non-`http(s)` input; never throws. */
export const openInBrowser = (target: string): void => {
  const url = parseWebUrl(target);
  if (url === null) {
    return;
  }
  const { command, args } = osOpenCommand(url.href);
  try {
    const child = spawn(command, [...args], {
      stdio: 'ignore',
      detached: true,
    });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Swallow: a UX nicety must never break the auth flow.
  }
};
