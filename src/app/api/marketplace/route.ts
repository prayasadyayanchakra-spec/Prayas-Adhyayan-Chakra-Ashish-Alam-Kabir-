import { NextResponse } from "next/server";
import { canManageScope, getSession, type AuthUser } from "@/lib/auth";
import { appendCatalogItem, getCatalogItems, updateCatalogItem } from "@/lib/data";
import { scopeKey, scopeMatches } from "@/lib/organization";

const marketplaceScopes = new Set(["prayas-publications", "prayas-book-rally", "amar-pathar"]);

function marketplaceScope(value: string) {
  const key = scopeKey(value);
  return marketplaceScopes.has(key) ? key : null;
}

function canManageCatalog(user: AuthUser | null, scope: string) {
  return Boolean(user && (user.role === "Superadmin" || (user.role === "InitiativeAdmin" && canManageScope(user, scope))));
}

function itemView(item: Record<string, string>) {
  return item.status === "Deleted" ? { ...item, status: "Deleted" } : item;
}

export async function GET(request: Request) {
  const user = getSession(request);
  const requested = new URL(request.url).searchParams.get("scope") ?? "";
  const allScopes = requested.trim().toLowerCase() === "all" && user?.role === "Superadmin";
  const scope = allScopes ? undefined : marketplaceScope(requested);
  if (!scope && !allScopes) return NextResponse.json({ error: "A valid initiative scope is required." }, { status: 400 });

  try {
    const canViewAll = Boolean(user && scope ? canManageCatalog(user, scope) : user?.role === "Superadmin" && allScopes);
    const items = await getCatalogItems(scope ?? undefined);
    const visible = canViewAll ? items : items.filter((item) => item.status !== "Deleted" && item.status !== "Hidden");
    return NextResponse.json({ scope: scope ?? "All", items: visible.map(itemView), categories: [...new Set(visible.map((item) => item.category).filter(Boolean))] });
  } catch {
    return NextResponse.json({ scope: scope ?? "All", items: [], categories: [] });
  }
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || (user.role !== "Superadmin" && user.role !== "InitiativeAdmin")) return NextResponse.json({ error: "Initiative admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const requestedScope = marketplaceScope(String(body.scope ?? ""));
  const scope = user.role === "Superadmin" ? requestedScope : marketplaceScope(user.scope);
  if (!scope || !canManageCatalog(user, scope) || (user.role !== "Superadmin" && requestedScope && !scopeMatches(user.scope, requestedScope))) return NextResponse.json({ error: "You cannot manage this initiative catalog." }, { status: 403 });

  const category = String(body.category ?? "").trim();
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (!category || !title || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) return NextResponse.json({ error: "Category, title, non-negative price and whole-number stock are required." }, { status: 400 });

  const now = new Date().toISOString();
  const itemId = crypto.randomUUID();
  await appendCatalogItem([itemId, scope, category, title, description, price.toFixed(2), String(stock), String(body.image ?? "").trim(), "Active", user.userId, now, now]);
  return NextResponse.json({ ok: true, itemId });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || (user.role !== "Superadmin" && user.role !== "InitiativeAdmin")) return NextResponse.json({ error: "Initiative admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const itemId = String(body.itemId ?? "");
  if (!itemId) return NextResponse.json({ error: "Item ID is required." }, { status: 400 });
  const item = (await getCatalogItems()).find((candidate) => candidate.itemId === itemId);
  if (!item || !canManageCatalog(user, item.scope)) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });

  const changes: Record<string, string> = { updatedAt: new Date().toISOString() };
  if (body.category !== undefined) changes.category = String(body.category).trim();
  if (body.title !== undefined) changes.title = String(body.title).trim();
  if (body.description !== undefined) changes.description = String(body.description).trim();
  if (body.image !== undefined) changes.image = String(body.image).trim();
  if (body.status !== undefined) {
    const status = String(body.status);
    if (!["Active", "Hidden", "Deleted"].includes(status)) return NextResponse.json({ error: "Invalid catalog status." }, { status: 400 });
    changes.status = status;
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) return NextResponse.json({ error: "Price must be non-negative." }, { status: 400 });
    changes.price = price.toFixed(2);
  }
  if (body.stock !== undefined) {
    const stock = Number(body.stock);
    if (!Number.isInteger(stock) || stock < 0) return NextResponse.json({ error: "Stock must be a non-negative whole number." }, { status: 400 });
    changes.stock = String(stock);
  }
  if (changes.title === "" || changes.category === "") return NextResponse.json({ error: "Title and category cannot be empty." }, { status: 400 });
  await updateCatalogItem(itemId, changes);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = getSession(request);
  if (!user || (user.role !== "Superadmin" && user.role !== "InitiativeAdmin")) return NextResponse.json({ error: "Initiative admin access required." }, { status: 403 });
  const itemId = new URL(request.url).searchParams.get("itemId") ?? "";
  const item = (await getCatalogItems()).find((candidate) => candidate.itemId === itemId);
  if (!item || !canManageCatalog(user, item.scope)) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  await updateCatalogItem(itemId, { status: "Deleted", updatedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}
