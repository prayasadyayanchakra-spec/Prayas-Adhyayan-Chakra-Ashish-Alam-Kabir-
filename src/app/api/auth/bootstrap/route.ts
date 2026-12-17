import { NextResponse } from "next/server";
import { appendUser, getUsers } from "@/lib/data";
import { hashPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const configuredSecret = process.env.BOOTSTRAP_SECRET;
  const body = await request.json().catch(() => ({}));
  if (!configuredSecret || body.bootstrapSecret !== configuredSecret) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const users = await getUsers();
  if (users.length) return NextResponse.json({ error: "Bootstrap is already complete." }, { status: 409 });
  const name = String(body.name ?? "").trim();
  const emailOrPhone = String(body.emailOrPhone ?? "").trim();
  const password = String(body.password ?? "");
  if (!name || !emailOrPhone || password.length < 12) return NextResponse.json({ error: "Name, identifier and a password of at least 12 characters are required." }, { status: 400 });
  await appendUser({ userId: crypto.randomUUID(), name, emailOrPhone, role: "Superadmin", scope: "All", status: "Active", passwordHash: hashPassword(password), approvedBy: "Bootstrap", createdAt: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
