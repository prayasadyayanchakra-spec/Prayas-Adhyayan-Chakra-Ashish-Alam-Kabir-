import { NextResponse } from "next/server";
import { getApplications, getStudentRecords, getUsers } from "@/lib/data";
import { setSession, verifyPassword, type AuthUser } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const identifier = String(body.identifier ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!identifier || !password) return NextResponse.json({ error: "Identifier and password are required." }, { status: 400 });

  let users;
  try {
    users = await getUsers();
  } catch {
    return NextResponse.json({ error: "Unable to connect to the account database. Check Google Sheets access and try again." }, { status: 503 });
  }
  let user = users.find((candidate) => candidate.emailOrPhone.trim().toLowerCase() === identifier);
  if (!user) {
    const normalizePhone = (value: string) => value.replace(/\D/g, "").slice(-10);
    const phone = normalizePhone(identifier);
    const records = phone ? (await getStudentRecords()).filter((student) => student.status === "Active" && normalizePhone(student.phone) === phone) : [];
    if (records.length === 1) {
      const record = records[0];
      const studentUser = users.find((candidate) => candidate.userId === record.userId && candidate.role === "Student");
      const application = (await getApplications()).find((candidate) => candidate.applicationId === record.applicationId);
      if (studentUser && application?.dateOfBirth) {
        const normalizeDate = (value: string) => {
          const trimmed = value.trim();
          const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
          if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
          const local = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
          if (local) return `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}`;
          return trimmed;
        };
        if (normalizeDate(password) === normalizeDate(application.dateOfBirth)) user = studentUser;
      }
    }
  }
  if (!user || !["Active", "Approved"].includes(user.status) || !verifyPassword(password, user.passwordHash)) return NextResponse.json({ error: "Invalid credentials, pending approval, or inactive account." }, { status: 401 });

  const sessionUser: AuthUser = { userId: user.userId, name: user.name, emailOrPhone: user.emailOrPhone, role: user.role as AuthUser["role"], scope: user.scope, status: user.status };
  const response = NextResponse.json({ ok: true, user: sessionUser });
  setSession(response, sessionUser);
  return response;
}
