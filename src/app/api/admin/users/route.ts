import { NextResponse } from "next/server";
import { canChangePassword, canManageTeachers, getSession, hashPassword } from "@/lib/auth";
import { appendUser, getUsers, updateUser } from "@/lib/data";
import { organizations, scopeMatches } from "@/lib/organization";

function safeUser({ passwordHash: _passwordHash, ...user }: Record<string, string>) { return user; }

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !(user.role === "Superadmin" || user.role === "SchoolAdmin" || user.role === "InitiativeAdmin")) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const users = await getUsers();
  const visible = user.role === "Superadmin" ? users : users.filter((candidate) => candidate.role !== "Superadmin" && scopeMatches(candidate.scope, user.scope));
  return NextResponse.json({ users: visible.map(safeUser) });
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const role = String(body.role ?? "Teacher");
  const scope = user.role === "Superadmin" ? String(body.scope ?? "") : user.scope;
  const allowedRoles = new Set(["Teacher", "SchoolAdmin", "InitiativeAdmin"]);
  if (!allowedRoles.has(role) || (role === "Teacher" ? !canManageTeachers(user, scope) : user.role !== "Superadmin")) return NextResponse.json({ error: "Only superadmins can create admin accounts; school admins can create teachers in their own scope." }, { status: 403 });
  const name = String(body.name ?? "").trim();
  const emailOrPhone = String(body.emailOrPhone ?? "").trim();
  const suppliedPassword = String(body.password ?? "");
  const password = suppliedPassword;
  if (!name || !emailOrPhone || password.length < 12 || !scope) return NextResponse.json({ error: "Name, identifier, scope and a password of at least 12 characters are required." }, { status: 400 });
  const organization = organizations.find((item) => item.key === scope);
  if ((["Teacher", "SchoolAdmin"].includes(role) && organization?.kind !== "school") || (role === "InitiativeAdmin" && organization?.kind !== "initiative")) return NextResponse.json({ error: "Account role must match the selected organization type." }, { status: 400 });
  if ((await getUsers()).some((candidate) => candidate.emailOrPhone.toLowerCase() === emailOrPhone.toLowerCase())) return NextResponse.json({ error: "An account with this identifier already exists." }, { status: 409 });
  const userId = crypto.randomUUID();
  const status = role === "Teacher" && user.role !== "Superadmin" ? "Pending" : "Approved";
  await appendUser({ userId, name, emailOrPhone, role, scope, status, passwordHash: hashPassword(password), approvedBy: status === "Approved" ? user.userId : "", createdAt: new Date().toISOString(), salary: "0" });
  return NextResponse.json({ ok: true, userId, status });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const targetUserId = String(body.userId ?? "");
  const users = await getUsers();
  const target = users.find((candidate) => candidate.userId === targetUserId);
  if (!target || !canChangePassword(user, target.role, target.scope)) return NextResponse.json({ error: "User not found or not in your scope." }, { status: 404 });
  const action = String(body.action ?? "change-password");
  if (action === "change-password") {
    const password = String(body.password ?? "");
    if (password.length < 12) return NextResponse.json({ error: "Password must be at least 12 characters." }, { status: 400 });
    await updateUser(targetUserId, { passwordHash: hashPassword(password), approvedBy: user.userId });
    return NextResponse.json({ ok: true });
  }
  if (action === "status" && user.role === "Superadmin" && ["Active", "Approved", "Suspended", "Deleted"].includes(String(body.status))) {
    await updateUser(targetUserId, { status: String(body.status), approvedBy: user.userId });
    return NextResponse.json({ ok: true });
  }
  if (action === "status" && user.role === "Superadmin" && target.role === "Teacher" && ["Rejected"].includes(String(body.status))) {
    await updateUser(targetUserId, { status: String(body.status), approvedBy: user.userId });
    return NextResponse.json({ ok: true });
  }
  if (action === "status" && target.role === "Teacher" && user.role === "SchoolAdmin" && scopeMatches(user.scope, target.scope) && String(body.status) === "Deleted") {
    await updateUser(targetUserId, { status: "Deleted", approvedBy: user.userId });
    return NextResponse.json({ ok: true });
  }
  if (action === "update") {
    if (!canChangePassword(user, target.role, target.scope)) return NextResponse.json({ error: "User is outside your scope." }, { status: 403 });
    const name = String(body.name ?? target.name).trim();
    const emailOrPhone = String(body.emailOrPhone ?? target.emailOrPhone).trim();
    if (!name || !emailOrPhone) return NextResponse.json({ error: "Name and identifier are required." }, { status: 400 });
    if ((await getUsers()).some((candidate) => candidate.userId !== targetUserId && candidate.emailOrPhone.toLowerCase() === emailOrPhone.toLowerCase())) return NextResponse.json({ error: "An account with this identifier already exists." }, { status: 409 });
    const changes: Record<string, string> = { name, emailOrPhone };
    if (body.salary !== undefined) {
      if (target.role !== "Teacher") return NextResponse.json({ error: "Salary can only be set for teacher accounts." }, { status: 400 });
      const salary = Number(body.salary);
      if (!Number.isFinite(salary) || salary < 0) return NextResponse.json({ error: "Salary must be a non-negative number." }, { status: 400 });
      changes.salary = salary.toFixed(2);
    }
    if (user.role === "Superadmin") {
      if (body.role !== undefined) {
        if (!["Teacher", "SchoolAdmin", "InitiativeAdmin"].includes(String(body.role))) return NextResponse.json({ error: "Invalid account role." }, { status: 400 });
        changes.role = String(body.role);
      }
      if (body.scope !== undefined) {
        const scope = String(body.scope);
        const organization = organizations.find((item) => item.key === scope);
        const role = changes.role ?? target.role;
        if (!organization || (role === "SchoolAdmin" && organization.kind !== "school") || (role === "InitiativeAdmin" && organization.kind !== "initiative")) return NextResponse.json({ error: "Account role must match a valid organization scope." }, { status: 400 });
        changes.scope = scope;
      }
    }
    const updatedRole = changes.role ?? target.role;
    const updatedScope = changes.scope ?? target.scope;
    const updatedOrganization = organizations.find((organization) => organization.key === updatedScope);
    if (!updatedOrganization || (["Teacher", "SchoolAdmin"].includes(updatedRole) && updatedOrganization.kind !== "school") || (updatedRole === "InitiativeAdmin" && updatedOrganization.kind !== "initiative")) return NextResponse.json({ error: "Account role must match a valid organization scope." }, { status: 400 });
    await updateUser(targetUserId, changes);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unsupported user action." }, { status: 400 });
}
