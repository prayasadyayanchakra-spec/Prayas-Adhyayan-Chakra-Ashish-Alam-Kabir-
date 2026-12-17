import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { appendPayrollPayment, appendStaff, deleteStaff, getPayrollPayments, getStaff, getUsers, updateStaff, updateUser } from "@/lib/data";
import { organizations, scopeMatches } from "@/lib/organization";

function canManage(user: NonNullable<ReturnType<typeof getSession>>, scope: string) {
  return organizations.some((item) => item.key === scope && item.kind === "school") && (user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, scope)));
}

function validDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const query = new URL(request.url).searchParams;
  const scope = user.role === "Superadmin" ? query.get("scope") ?? "" : user.scope;
  if (scope && !canManage(user, scope)) return NextResponse.json({ error: "You cannot access staff records for this school." }, { status: 403 });
  const [allStaff, payroll, users] = await Promise.all([getStaff(scope || undefined), getPayrollPayments(scope || undefined), getUsers()]);
  const teachers = users.filter((candidate) => candidate.role === "Teacher" && ["Approved", "Active"].includes(candidate.status) && (!scope || scopeMatches(scope, candidate.scope))).map((candidate) => ({ staffId: candidate.userId, scope: candidate.scope, name: candidate.name, position: "Teacher", salary: candidate.salary || "0", phone: candidate.emailOrPhone, status: candidate.status }));
  return NextResponse.json({ staff: [...teachers, ...allStaff.filter((person) => person.status !== "Deleted")], payroll });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  if (!canManage(user, scope)) return NextResponse.json({ error: "You cannot manage staff for this school." }, { status: 403 });
  const action = String(body.action ?? "staff");
  if (action === "payroll") {
    const staffId = String(body.staffId ?? "");
    const [staffRecords, users] = await Promise.all([getStaff(scope), getUsers()]);
    const staff = staffRecords.find((person) => person.staffId === staffId && person.status === "Active") ?? users.find((person) => person.userId === staffId && person.role === "Teacher" && ["Approved", "Active"].includes(person.status) && scopeMatches(person.scope, scope));
    const payPeriod = String(body.payPeriod ?? "").trim();
    const amount = Number(body.amount);
    const paymentMethod = String(body.paymentMethod ?? "");
    const paidAt = String(body.paidAt ?? "");
    if (!staff || !/^\d{4}-\d{2}$/.test(payPeriod) || !Number.isFinite(amount) || amount <= 0 || !["Cash", "Bank"].includes(paymentMethod) || !validDate(paidAt)) return NextResponse.json({ error: "Select active staff and provide a valid pay period, positive amount, payment method and payment date." }, { status: 400 });
    const payrollId = crypto.randomUUID();
    await appendPayrollPayment([payrollId, staffId, scope, payPeriod, amount.toFixed(2), paymentMethod, paidAt, String(body.reference ?? "").trim(), user.userId, new Date().toISOString()]);
    return NextResponse.json({ ok: true, payrollId });
  }
  const name = String(body.name ?? "").trim();
  const position = String(body.position ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const salary = Number(body.salary);
  if (!name || !position || !Number.isFinite(salary) || salary < 0) return NextResponse.json({ error: "Name, position and a valid non-negative salary are required." }, { status: 400 });
  const now = new Date().toISOString();
  const staffId = crypto.randomUUID();
  await appendStaff([staffId, scope, name, position, salary.toFixed(2), phone, "Active", now, now]);
  return NextResponse.json({ ok: true, staffId });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !["Superadmin", "SchoolAdmin"].includes(user.role)) return NextResponse.json({ error: "School administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const staffId = String(body.staffId ?? "");
  const staff = (await getStaff()).find((person) => person.staffId === staffId && person.status !== "Deleted");
  const teacher = staff ? undefined : (await getUsers()).find((person) => person.userId === staffId && person.role === "Teacher" && person.status !== "Deleted");
  const targetScope = staff?.scope ?? teacher?.scope;
  if (!targetScope || !canManage(user, targetScope)) return NextResponse.json({ error: "Staff member not found or outside your school." }, { status: 404 });
  if (String(body.action ?? "") === "delete") {
    if (teacher) await updateUser(staffId, { status: "Deleted", approvedBy: user.userId });
    else await deleteStaff(staffId);
    return NextResponse.json({ ok: true });
  }
  const changes: Record<string, string> = { updatedAt: new Date().toISOString() };
  if (body.name !== undefined) changes.name = String(body.name).trim();
  if (body.position !== undefined) changes.position = String(body.position).trim();
  if (body.phone !== undefined) changes.phone = String(body.phone).trim();
  if (body.salary !== undefined) {
    const salary = Number(body.salary);
    if (!Number.isFinite(salary) || salary < 0) return NextResponse.json({ error: "Salary must be a non-negative number." }, { status: 400 });
    changes.salary = salary.toFixed(2);
  }
  if (teacher) await updateUser(staffId, changes);
  else await updateStaff(staffId, changes);
  return NextResponse.json({ ok: true });
}
