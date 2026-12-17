import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { appendExpense, deleteExpense, getExpenses, updateExpense } from "@/lib/data";
import { organizations, scopeMatches } from "@/lib/organization";

function isSchoolScope(scope: string) {
  return organizations.some((organization) => organization.key === scope && organization.kind === "school");
}

function canManage(user: NonNullable<ReturnType<typeof getSession>>, scope: string) {
  return isSchoolScope(scope) && (user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, scope)));
}

function validDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const requestedScope = new URL(request.url).searchParams.get("scope") ?? "";
  const scope = user.role === "Superadmin" ? requestedScope : user.scope;
  if (scope && !canManage(user, scope)) return NextResponse.json({ error: "You cannot access expenses for this school." }, { status: 403 });
  const expenses = await getExpenses(scope || undefined);
  return NextResponse.json({ expenses: expenses.filter((expense) => expense.status !== "Deleted") });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  if (!canManage(user, scope)) return NextResponse.json({ error: "You cannot manage expenses for this school." }, { status: 403 });
  const className = String(body.className ?? "");
  const category = String(body.category ?? "").trim();
  const description = String(body.description ?? "").trim();
  const amount = Number(body.amount);
  const paymentMethod = String(body.paymentMethod ?? "");
  const expenseDate = String(body.expenseDate ?? "");
  if ((className && !["Ankur", "Kuhi", "Sopan", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"].includes(className)) || !category || !Number.isFinite(amount) || amount <= 0 || !["Cash", "Bank"].includes(paymentMethod) || !validDate(expenseDate)) return NextResponse.json({ error: "Valid class, category, positive amount, payment method and expense date are required." }, { status: 400 });
  const expenseId = crypto.randomUUID();
  const now = new Date().toISOString();
  await appendExpense([expenseId, scope, className, category, description, amount.toFixed(2), paymentMethod, expenseDate, user.userId, now, now, "Active"]);
  return NextResponse.json({ ok: true, expenseId });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const expenseId = String(body.expenseId ?? "");
  const expense = (await getExpenses()).find((item) => item.expenseId === expenseId && item.status !== "Deleted");
  if (!expense || !canManage(user, expense.scope)) return NextResponse.json({ error: "Expense not found or outside your school." }, { status: 404 });
  const action = String(body.action ?? "update");
  if (action === "delete") {
    await deleteExpense(expenseId);
    return NextResponse.json({ ok: true });
  }
  const changes: Record<string, string> = { updatedAt: new Date().toISOString() };
  if (body.className !== undefined) changes.className = String(body.className);
  if (body.category !== undefined) changes.category = String(body.category).trim();
  if (body.description !== undefined) changes.description = String(body.description).trim();
  if (body.paymentMethod !== undefined) {
    if (!["Cash", "Bank"].includes(String(body.paymentMethod))) return NextResponse.json({ error: "Payment method must be Cash or Bank." }, { status: 400 });
    changes.paymentMethod = String(body.paymentMethod);
  }
  if (body.expenseDate !== undefined) {
    if (!validDate(String(body.expenseDate))) return NextResponse.json({ error: "Expense date is invalid." }, { status: 400 });
    changes.expenseDate = String(body.expenseDate);
  }
  if (body.amount !== undefined) {
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Expense amount must be positive." }, { status: 400 });
    changes.amount = amount.toFixed(2);
  }
  await updateExpense(expenseId, changes);
  return NextResponse.json({ ok: true });
}
