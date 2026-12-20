/**
 * Detection of internal / QA / synthetic accounts.
 *
 * These accounts are created by the nightly e2e suite, smoke checks and manual QA.
 * They must never receive customer-facing lifecycle email (the weekly digest) and
 * they must never be counted as real acquisition — otherwise every growth metric
 * is diluted by synthetic traffic.
 *
 * The rules live in their own module (no database import) so that both the API
 * server and the standalone weekly-digest job can use them.
 */

/** Reserved documentation domains (RFC 2606 / RFC 6761) — cannot belong to a real signup. */
export const TEST_EMAIL_DOMAINS = [
  'example.invalid',
  'example.com',
  'example.org',
  'example.net',
  'invalid',
  'invalid.local',
  'test.local',
  'localhost',
];

/** Local-part shapes produced by the automated suites and manual QA. */
export const TEST_EMAIL_LOCAL_PATTERNS: RegExp[] = [
  /^nightly/i,        // nightly-*, nightly_smoke
  /^qa[-_]/i,         // qa-*, qa_*
  /^e2e/i,            // e2eprof*, e2e-*
  /^tpltest/i,        // tpltest-*
  /^apitest/i,        // apitest@*
  /^redirecttest/i,   // redirecttest@*
  /^newuser$/i,       // newuser@*
  /^proftest/i,       // proftest3344@*
  /^prof.*test/i,     // prof<anything>test
  /^skip\d/i,         // skip1792411166@*
  /^healthcheck/i,    // healthcheck-*
  /^smoke[-_]/i,      // smoke-*
  /^test$/i,          // test@
  /^test[-_.]/i,      // test_nightly, test-user
  /^test[a-z]*\d+$/i, // testuser2, test2
  /[-_.]test$/i,      // storyboard-test, profile-test
  /[-_.]tests?$/i,
  /[-_.]test[-_]/i,
];

export function isTestEmail(email: string): boolean {
  const normalized = String(email || '').toLowerCase().trim();
  if (!normalized) return true;

  const at = normalized.lastIndexOf('@');
  if (at < 0) return true;

  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);

  if (TEST_EMAIL_DOMAINS.includes(domain)) return true;
  if (domain.endsWith('.invalid')) return true;

  return TEST_EMAIL_LOCAL_PATTERNS.some((pattern) => pattern.test(local));
}

/** Human-readable reason, used by the API and by the acquisition report. */
export function testEmailReason(email: string): string {
  const normalized = String(email || '').toLowerCase().trim();
  const at = normalized.lastIndexOf('@');
  const local = at < 0 ? normalized : normalized.slice(0, at);
  const domain = at < 0 ? '' : normalized.slice(at + 1);

  if (TEST_EMAIL_DOMAINS.includes(domain)) return `reserved_domain:${domain}`;
  if (domain.endsWith('.invalid')) return `reserved_domain:${domain}`;

  const matched = TEST_EMAIL_LOCAL_PATTERNS.find((pattern) => pattern.test(local));
  return matched ? `local_part_pattern:${matched.source}` : '';
}
