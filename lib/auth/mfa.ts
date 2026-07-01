/**
 * Multi-Factor Authentication scaffolding — STUB.
 *
 * These functions define the seams for a future TOTP (RFC 6238) integration
 * (e.g. `otplib` + a QR provisioning URI). They intentionally contain no real
 * crypto verification yet; wiring a real library in later touches only this file
 * plus the `mfa_enabled` / `mfa_secret` columns already present on aegis_users.
 */

import { randomBytes } from "node:crypto";

export interface MfaEnrollment {
  /** Base32-ish shared secret to persist on the user (aegis_users.mfa_secret). */
  secret: string;
  /** otpauth:// URI a real authenticator app would render as a QR code. */
  otpauthUri: string;
}

/**
 * Generate a new MFA secret + provisioning URI.
 * STUB: secret is random but no TOTP algorithm is bound yet.
 */
export function generateMfaSecret(accountLabel: string): MfaEnrollment {
  const secret = randomBytes(20).toString("hex");
  const issuer = "AegisGateway";
  const otpauthUri = `otpauth://totp/${encodeURIComponent(
    `${issuer}:${accountLabel}`,
  )}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
  return { secret, otpauthUri };
}

/**
 * Verify a user-supplied MFA token against their stored secret.
 * STUB: always returns false so MFA cannot be silently bypassed as "passing".
 * Replace with a real TOTP window check before enabling MFA in production.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- params are the stub contract
export function verifyMfaToken(secret: string, token: string): boolean {
  return false;
}
