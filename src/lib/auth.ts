import crypto from "crypto";
import { cookies, headers } from "next/headers";
import {
  AUTH_SECRET,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  SIGNED_URL_TTL_SECONDS,
} from "./config";
import { getDb, toPlainRow } from "./db";
import type { UserProfile, UserRole } from "./types";

interface SessionPayload {
  uid: string;
  fid: string;
  exp: number;
}

interface SignedFilePayload {
  mid: string;
  fid: string;
  kind: "original" | "preview";
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHash, "hex");
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

function signPayload(data: string): string {
  return crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(data)
    .digest("base64url");
}

function encodeToken<T extends object>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

function decodeToken<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function createSessionToken(userId: string, familyId: string): string {
  const payload: SessionPayload = {
    uid: userId,
    fid: familyId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  return encodeToken(payload);
}

export function verifySessionToken(token: string): SessionPayload | null {
  const payload = decodeToken<SessionPayload>(token);
  if (!payload) return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export async function setSessionCookie(userId: string, familyId: string) {
  const token = createSessionToken(userId, familyId);
  const store = await cookies();
  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto") || "";
  const origin = hdrs.get("origin") || "";
  const isHttps =
    proto === "https" ||
    origin.startsWith("https://") ||
    (process.env.NEXT_PUBLIC_APP_URL || "").startsWith("https://");

  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: isHttps,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<UserProfile | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const verified = verifySessionToken(token);
    if (!verified) return null;

    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, family_id, email, display_name, avatar_url, role, bio, favorite_destination, created_at
         FROM users WHERE id = ? AND family_id = ?`
      )
      .get(verified.uid, verified.fid) as
      | {
          id: string;
          family_id: string;
          email: string;
          display_name: string;
          avatar_url: string | null;
          role: UserRole;
          bio: string;
          favorite_destination: string;
          created_at: string;
        }
      | undefined;

    const plainRow = toPlainRow(row);
    if (!plainRow) return null;
    return plainRow;
  } catch {
    return null;
  }
}

export function createSignedFileUrls(mediaId: string, familyId: string) {
  const exp = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
  const previewToken = encodeToken<SignedFilePayload>({
    mid: mediaId,
    fid: familyId,
    kind: "preview",
    exp,
  });
  const originalToken = encodeToken<SignedFilePayload>({
    mid: mediaId,
    fid: familyId,
    kind: "original",
    exp,
  });
  return {
    preview_url: `/api/files/preview/${mediaId}?token=${encodeURIComponent(previewToken)}`,
    original_url: `/api/files/original/${mediaId}?token=${encodeURIComponent(originalToken)}`,
    download_url: `/api/files/original/${mediaId}?token=${encodeURIComponent(originalToken)}&download=1`,
  };
}

export function verifySignedFileToken(
  token: string,
  mediaId: string,
  kind: "original" | "preview"
): SignedFilePayload | null {
  const payload = decodeToken<SignedFilePayload>(token);
  if (!payload) return null;
  if (payload.mid !== mediaId || payload.kind !== kind) return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}
