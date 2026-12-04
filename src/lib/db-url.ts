/**
 * pg treats sslmode=prefer, require and verify-ca as verify-full and logs a security
 * warning on every cold start. Asking for verify-full explicitly keeps the same
 * behaviour (encrypted, certificate checked) without the warning, and keeps it
 * when pg v9 changes what those aliases mean.
 */
export function withVerifiedSsl(connectionString: string): string {
  return connectionString.replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/i, "$1verify-full");
}
