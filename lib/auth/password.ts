/**
 * Password hashing (bcryptjs). Runs only in the Node.js runtime (route handlers),
 * never in Edge middleware. Hashes and plaintext are never logged or returned.
 */

import bcrypt from "bcryptjs";

const COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
