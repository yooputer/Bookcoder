// Only allow same-site relative paths as post-login redirect targets.
// Control chars/space/backslash are rejected: the URL parser strips or rewrites them, e.g. "/\t/evil.com" → "//evil.com".
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !/[\x00-\x20\\]/.test(next) ? next : '/'
}
