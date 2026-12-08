import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// OWASP-recommended scrypt cost. Stored with the hash so it can be raised later.
const COST = { N: 2 ** 16, r: 8, p: 1 };

// Each hash needs 64 MB. Three at a time keeps a burst of sign-ins from using up the server's memory; the rest wait their turn.
let busy = 0; const queue: (() => void)[] = [];
async function derive(password: string, salt: Buffer, o: ScryptOptions) {
  if (busy >= 3) await new Promise<void>((go) => queue.push(go)); else busy++;
  try { return await new Promise<Buffer>((ok, no) => scrypt(password.normalize("NFKC"), salt, 32, { ...o, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k)))); }
  finally { const next = queue.shift(); if (next) next(); else busy--; } // hand the place straight to the next one
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [kind, N, r, p, salt, key] = stored.split("$");
  if (kind !== "scrypt" || !key) return false;
  const want = Buffer.from(key, "base64");
  const got = await derive(password, Buffer.from(salt, "base64"), { N: +N, r: +r, p: +p });
  return got.length === want.length && timingSafeEqual(got, want);
}
