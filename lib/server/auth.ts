import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { Partner } from "@/lib/finance";

const globalForAuth = globalThis as typeof globalThis & {
  __wmeFallbackSigningKey?: Buffer;
};

function getSigningKey(): Buffer {
  const envKey = process.env.SESSION_SECRET;
  if (envKey && envKey.length >= 16) {
    return Buffer.from(envKey, "utf8");
  }
  if (!globalForAuth.__wmeFallbackSigningKey) {
    globalForAuth.__wmeFallbackSigningKey = crypto.randomBytes(32);
  }
  return globalForAuth.__wmeFallbackSigningKey;
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passcode, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, "hex");
  const actual = crypto.scryptSync(passcode, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyEnvPasscode(passcode: string): boolean {
  const envPass = process.env.SHOP_ACCESS_PASSCODE;
  if (!envPass) return false;
  const a = Buffer.from(passcode, "utf8");
  const b = Buffer.from(envPass, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface SessionPayload {
  partner: Partner;
  exp: number;
}

export function signSessionToken(partner: Partner): string {
  const payload: SessionPayload = {
    partner,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.partner || !["BILAL", "USAMA", "RANA"].includes(parsed.partner)) {
      return null;
    }
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function requireAuth(req: NextRequest): SessionPayload | null {
  const auth = req.headers.get("authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  return verifySessionToken(token);
}

export function isValidPartner(val: unknown): val is Partner {
  return val === "BILAL" || val === "USAMA" || val === "RANA";
}
