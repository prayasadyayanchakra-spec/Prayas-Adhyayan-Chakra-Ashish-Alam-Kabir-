import { NextResponse } from "next/server";
import { getSession, type AuthUser } from "@/lib/auth";
import { getCatalogItems, getMarketplaceOrders, appendMarketplaceOrder, updateCatalogItem, updateMarketplaceOrder } from "@/lib/data";
import { scopeKey, scopeMatches } from "@/lib/organization";

const marketplaceScopes = new Set(["prayas-publications", "prayas-book-rally", "amar-pathar"]);
const orderStatuses = new Set(["Pending", "Confirmed", "Packed", "Shipped", "Completed", "Cancelled"]);

function validScope(value: string) {
  const key = scopeKey(value);
  return marketplaceScopes.has(key) ? key : null;
}

function canManageOrders(user: AuthUser | null, scope: string) {
  return Boolean(user && (user.role === "Superadmin" || (user.role === "InitiativeAdmin" && scopeMatches(user.scope, scope))));
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || (user.role !== "Superadmin" && user.role !== "InitiativeAdmin")) return NextResponse.json({ error: "Initiative admin access required." }, { status: 403 });
  const requested = new URL(request.url).searchParams.get("scope") ?? "";
  const allScopes = requested.trim().toLowerCase() === "all" && user.role === "Superadmin";
  const scope = allScopes ? undefined : validScope(requested);
  if (!scope && !allScopes) return NextResponse.json({ error: "A valid initiative scope is required." }, { status: 400 });
  if (scope && !canManageOrders(user, scope)) return NextResponse.json({ error: "You cannot view orders for this initiative." }, { status: 403 });
  const orders = await getMarketplaceOrders(scope ?? undefined);
  return NextResponse.json({ scope: scope ?? "All", orders });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const scope = validScope(String(body.scope ?? ""));
  const itemId = String(body.itemId ?? "").trim();
  const customerName = String(body.customerName ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const address = String(body.address ?? "").trim();
  const quantity = Number(body.quantity);
  if (!scope || !itemId || !customerName || !phone || !address || !Number.isInteger(quantity) || quantity < 1) return NextResponse.json({ error: "Item, customer name, phone, address and a valid quantity are required." }, { status: 400 });
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address or leave it blank." }, { status: 400 });

  const item = (await getCatalogItems(scope)).find((candidate) => candidate.itemId === itemId && candidate.status === "Active");
  const stock = Number(item?.stock);
  const unitPrice = Number(item?.price);
  if (!item || !Number.isFinite(stock) || !Number.isFinite(unitPrice)) return NextResponse.json({ error: "This catalog item is no longer available." }, { status: 404 });
  if (quantity > stock) return NextResponse.json({ error: `Only ${stock} item${stock === 1 ? "" : "s"} currently available.` }, { status: 409 });

  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const total = unitPrice * quantity;
  await appendMarketplaceOrder([orderId, scope, itemId, item.title, String(quantity), unitPrice.toFixed(2), total.toFixed(2), customerName, email, phone, address, "Pending", now, now, ""]);
  await updateCatalogItem(itemId, { stock: String(stock - quantity), updatedAt: now });
  return NextResponse.json({ ok: true, orderId, totalAmount: total.toFixed(2), status: "Pending" });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || (user.role !== "Superadmin" && user.role !== "InitiativeAdmin")) return NextResponse.json({ error: "Initiative admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const orderId = String(body.orderId ?? "");
  const status = String(body.status ?? "");
  if (!orderId || !orderStatuses.has(status)) return NextResponse.json({ error: "Order ID and valid status are required." }, { status: 400 });
  const orders = await getMarketplaceOrders();
  const order = orders.find((candidate) => candidate.orderId === orderId);
  if (!order || !canManageOrders(user, order.scope)) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status !== "Cancelled" && status === "Cancelled") {
    const item = (await getCatalogItems(order.scope)).find((candidate) => candidate.itemId === order.itemId);
    if (item) await updateCatalogItem(item.itemId, { stock: String(Number(item.stock || 0) + Number(order.quantity || 0)), updatedAt: new Date().toISOString() });
  }
  await updateMarketplaceOrder(orderId, { status, fulfilledBy: user.userId, updatedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true, status });
}
