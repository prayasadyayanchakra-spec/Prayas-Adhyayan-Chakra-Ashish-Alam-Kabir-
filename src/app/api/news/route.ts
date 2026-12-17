import { NextResponse } from "next/server";
import { canManageNews, canManageScope, getSession } from "@/lib/auth";
import { appendNews, deleteNews, getNews, updateNews } from "@/lib/data";

export async function GET(request: Request) {
  const user = getSession(request);
  try {
    const records = await getNews(!user || !canManageNews(user));
    const visible = user?.role === "Superadmin"
      ? records
      : user?.role === "SchoolAdmin"
        ? records.filter((item) => item.scope !== "All" && canManageScope(user, item.scope))
        : records;
    return NextResponse.json({ news: visible });
  } catch (error) {
    console.error("News could not be loaded", error);
    return NextResponse.json({ error: "Unable to load news." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !canManageNews(user)) return NextResponse.json({ error: "School admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  if (!title || !description) return NextResponse.json({ error: "Title and description are required." }, { status: 400 });
  const category = String(body.category ?? "All").trim();
  const allowedCategories = new Set(["All", "Politics", "Sports", "Assam", "National", "International", "Entertainment", "Technology", "Business", "Health", "Science", "Environment", "Government", "Employment"]);
  if (!allowedCategories.has(category)) return NextResponse.json({ error: "Select a valid news category." }, { status: 400 });
  const now = new Date().toISOString();
  const newsId = crypto.randomUUID();
  const scope = user.role === "Superadmin" ? String(body.scope ?? "All") : user.scope;
  await appendNews([newsId, title, description, String(body.date ?? now.slice(0, 10)), String(body.link ?? ""), String(body.image ?? ""), String(body.label ?? "News"), category, "Active", user.userId, now, now, String(body.content ?? ""), scope]);
  return NextResponse.json({ ok: true, newsId });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !canManageNews(user)) return NextResponse.json({ error: "School admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const newsId = String(body.newsId ?? "");
  if (!newsId) return NextResponse.json({ error: "News ID is required." }, { status: 400 });
  const existing = (await getNews()).find((item) => item.newsId === newsId);
  if (!existing || (user.role !== "Superadmin" && (existing.scope === "All" || !canManageScope(user, existing.scope)))) return NextResponse.json({ error: "News item not found." }, { status: 404 });
  const changes: Record<string, string> = { updatedAt: new Date().toISOString() };
  for (const field of ["title", "description", "date", "link", "image", "label", "category", "status", "content"] as const) if (body[field] !== undefined) changes[field] = String(body[field]);
  if (user.role === "Superadmin" && body.scope !== undefined) changes.scope = String(body.scope);
  if (changes.category && !new Set(["All", "Politics", "Sports", "Assam", "National", "International", "Entertainment", "Technology", "Business", "Health", "Science", "Environment", "Government", "Employment"]).has(changes.category)) return NextResponse.json({ error: "Select a valid news category." }, { status: 400 });
  if (!(await updateNews(newsId, changes))) return NextResponse.json({ error: "News item not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = getSession(request);
  if (!user || !canManageNews(user)) return NextResponse.json({ error: "School admin access required." }, { status: 403 });
  const newsId = new URL(request.url).searchParams.get("newsId") ?? "";
  const existing = (await getNews()).find((item) => item.newsId === newsId);
  if (!newsId || !existing || (user.role !== "Superadmin" && (existing.scope === "All" || !canManageScope(user, existing.scope)))) return NextResponse.json({ error: "News item not found." }, { status: 404 });
  if (!(await deleteNews(newsId))) return NextResponse.json({ error: "News item not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
