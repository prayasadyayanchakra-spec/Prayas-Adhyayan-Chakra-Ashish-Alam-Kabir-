import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { appendSchoolNotification, deleteSchoolNotification, getSchoolNotifications, updateSchoolNotification } from "@/lib/data";
import { organizations, scopeMatches } from "@/lib/organization";

function schoolScope(scope: string) {
  return organizations.some((organization) => organization.key === scope && organization.kind === "school");
}

function authorized(user: NonNullable<ReturnType<typeof getSession>>, scope: string) {
  return schoolScope(scope) && (user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, scope)));
}

function validLink(value: string) {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function validDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const scope = new URL(request.url).searchParams.get("scope") ?? "";
  if (!schoolScope(scope)) return NextResponse.json({ error: "A valid school is required." }, { status: 400 });
  const notifications = await getSchoolNotifications(scope);
  return NextResponse.json({ notifications: notifications.filter((item) => item.status === "Active").sort((a, b) => b.date.localeCompare(a.date)).map((item) => ({ ...item, link: validLink(item.link) ? item.link : "" })) });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  if (!authorized(user, scope)) return NextResponse.json({ error: "You cannot manage notifications for this school." }, { status: 403 });
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const date = String(body.date ?? "");
  const link = String(body.link ?? "").trim();
  if (!title || !validDate(date) || !validLink(link)) return NextResponse.json({ error: "Notification title, valid date and safe link are required." }, { status: 400 });
  const notificationId = crypto.randomUUID();
  const now = new Date().toISOString();
  await appendSchoolNotification([notificationId, scope, title, description, date, link, "Active", user.userId, now, now]);
  return NextResponse.json({ ok: true, notificationId });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const notificationId = String(body.notificationId ?? "");
  const notification = (await getSchoolNotifications()).find((item) => item.notificationId === notificationId);
  if (!notification || !authorized(user, notification.scope)) return NextResponse.json({ error: "Notification not found or outside your school." }, { status: 404 });
  if (String(body.action ?? "") === "delete") {
    await deleteSchoolNotification(notificationId);
    return NextResponse.json({ ok: true });
  }
  const changes: Record<string, string> = { updatedAt: new Date().toISOString() };
  if (body.title !== undefined) changes.title = String(body.title).trim();
  if (body.description !== undefined) changes.description = String(body.description).trim();
  if (body.date !== undefined) {
    if (!validDate(String(body.date))) return NextResponse.json({ error: "Notification date is invalid." }, { status: 400 });
    changes.date = String(body.date);
  }
  if (body.link !== undefined) {
    const link = String(body.link).trim();
    if (!validLink(link)) return NextResponse.json({ error: "Notification links must use http, https, or a site-relative path." }, { status: 400 });
    changes.link = link;
  }
  await updateSchoolNotification(notificationId, changes);
  return NextResponse.json({ ok: true });
}
