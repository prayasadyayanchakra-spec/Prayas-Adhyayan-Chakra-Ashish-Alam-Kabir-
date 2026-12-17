import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { scopeMatches } from "@/lib/organization";

export type Role = "Superadmin" | "SchoolAdmin" | "Teacher" | "InitiativeAdmin" | "Student";
export type AuthUser = { userId: string; name: string; emailOrPhone: string; role: Role; scope: string; status: string };
export const sessionCookieName = "pacb_session";

function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
  return createHash("sha256").update(secret).digest();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, encoded: string) {
  const [, salt, expected] = encoded.split("$");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const target = Buffer.from(expected, "hex");
  return actual.length === target.length && timingSafeEqual(actual, target);
}

export function setSession(response: NextResponse, user: AuthUser) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 1000 * 60 * 60 * 8 })).toString("base64url");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sessionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const token = [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
  response.cookies.set(sessionCookieName, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 8, path: "/" });
}

export function clearSession(response: NextResponse) {
  response.cookies.set(sessionCookieName, "", { httpOnly: true, expires: new Date(0), path: "/" });
}

export function getSession(request: Request): AuthUser | null {
  const token = request.headers.get("cookie")?.match(new RegExp(`${sessionCookieName}=([^;]+)`))?.[1];
  if (!token) return null;
  try {
    const [ivText, tagText, encryptedText] = token.split(".");
    const decipher = createDecipheriv("aes-256-gcm", sessionKey(), Buffer.from(ivText, "base64url"));
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    const encodedPayload = Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64url")), decipher.final()]).toString("utf8");
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as AuthUser & { exp: number };
    return payload.exp > Date.now() ? payload : null;
  } catch { return null; }
}

export function canManageApplications(user: AuthUser) {
  return user.role === "Superadmin" || user.role === "SchoolAdmin" || user.role === "InitiativeAdmin";
}

export function canManageUser(user: AuthUser, targetScope: string) {
  return user.role === "Superadmin" || ((user.role === "SchoolAdmin" || user.role === "InitiativeAdmin") && scopeMatches(user.scope, targetScope));
}

export function canManageScope(user: AuthUser, targetScope: string, includeInitiativeAdmin = true) {
  if (user.role === "Superadmin") return true;
  if (user.role === "SchoolAdmin") return scopeMatches(user.scope, targetScope);
  return includeInitiativeAdmin && user.role === "InitiativeAdmin" && scopeMatches(user.scope, targetScope);
}

export function canManageTeachers(user: AuthUser, targetScope: string) {
  return user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, targetScope));
}

export function canChangePassword(user: AuthUser, targetRole: string, targetScope: string) {
  return user.role === "Superadmin" || (user.role === "SchoolAdmin" && targetRole === "Teacher" && scopeMatches(user.scope, targetScope));
}

export function canManageFeeStructures(user: AuthUser) {
  return user.role === "Superadmin";
}

export function canManageNews(user: AuthUser) {
  return user.role === "Superadmin" || user.role === "SchoolAdmin";
}

export function canViewStudent(user: AuthUser, targetUserId: string) {
  return user.role === "Superadmin" || (user.role === "Student" && user.userId === targetUserId);
}
