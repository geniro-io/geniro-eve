import { connect } from '@vercel/connect/eve';
import { defineMcpClientConnection } from 'eve/connections';

/**
 * Linear connection — registered as `linear` (name derived from this filename).
 *
 * Wires Linear's hosted MCP server in so the manager can gather full business
 * context for a task: the issue itself plus its parent/epic, project, milestone,
 * sibling and in-progress issues, and linked/blocking issues. Gathering is
 * read-only by default; outward-facing changes (comments, status, assignment)
 * are gated by the manager's human-in-the-loop rules, not exposed freely.
 *
 * Auth is interactive OAuth via Vercel Connect — no static token. The first
 * call that needs Linear surfaces a sign-in challenge (a URL the user visits);
 * Vercel Connect brokers the OAuth flow, stores and refreshes the credentials,
 * and resolves the bearer per step. The model never sees the URL or the token.
 * It discovers the available tools through the built-in `connection__search`
 * and calls them as `connection__linear__<tool>`.
 */
const LINEAR_MCP_URL = 'https://mcp.linear.app/mcp';

export default defineMcpClientConnection({
  url: LINEAR_MCP_URL,
  description:
    'Linear workspace: issues, sub-issues, projects, milestones/cycles, labels, ' +
    'and comment threads. Use it to gather the full business context around a ' +
    'task — the issue plus its parent/epic, project, milestone, sibling and ' +
    'in-progress issues, and linked/blocking issues. Only post comments or change ' +
    'issue state when the user has explicitly authorized it.',
  auth: connect('oauth/linear'),
});
