import { NextResponse } from "next/server";
import { canManageApplications, canManageScope, getSession, hashPassword } from "@/lib/auth";
import { admissionClasses, feeClassName, scopeMatches } from "@/lib/organization";
import { appendPayment, appendStudentRecord, appendUser, getApplications, getApplicationDetails, getFeeStructures, getPayments, getStudentRecords, updateApplication, updatePayment, updateStudentRecord } from "@/lib/data";

const statuses = new Set(["Pending", "Approved", "Rejected", "PaymentPending", "Enrolled"]);
const paymentTypes = new Set(["Admission", "Monthly", "Yearly", "Installment 1", "Installment 2", "Installment 3"]);

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function feeAmount(type: string, fee: Record<string, string> | undefined) {
  if (!fee) return null;
  const key = type === "Admission" ? "admissionFee" : type === "Monthly" ? "monthlyFee" : type === "Yearly" ? "yearlyFee" : type === "Installment 1" ? "installment1" : type === "Installment 2" ? "installment2" : "installment3";
  const amount = Number(fee[key]);
  return Number.isFinite(amount) ? amount : null;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !canManageApplications(user)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const url = new URL(request.url);
  const allApplications = await getApplications();
  const applications = user.role === "Superadmin" ? allApplications : allApplications.filter((application) => scopeMatches(user.scope, application.school));
  const downloadId = url.searchParams.get("download");
  if (downloadId) {
    const application = applications.find((item) => item.applicationId === downloadId);
    if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    const details = await getApplicationDetails(downloadId);
    const rows = [...Object.entries(application), ...(details ? Object.entries(details) : [])].map(([key, value]) => `${csvCell(key)},${csvCell(value)}`);
    return new Response(["Field,Value", ...rows].join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="application-${downloadId}.csv"` } });
  }
  const payments = (await getPayments()).filter((payment) => user.role === "Superadmin" || scopeMatches(user.scope, payment.scope));
  return NextResponse.json({ applications: applications.map(({ passwordHash: _passwordHash, ...application }) => application), payments });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !canManageApplications(user)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const applicationId = String(body.applicationId ?? "");
  if (!applicationId) return NextResponse.json({ error: "Application ID is required." }, { status: 400 });
  const applications = await getApplications();
  const application = applications.find((item) => item.applicationId === applicationId);
  if (!application || !canManageScope(user, application.school)) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const action = String(body.action ?? "status");

  if (action === "status") {
    const status = String(body.status ?? "");
    if (!statuses.has(status)) return NextResponse.json({ error: "Invalid application status." }, { status: 400 });
    await updateApplication(applicationId, { status });
    return NextResponse.json({ ok: true, status });
  }

  if (action === "approve-payment") {
    const type = String(body.type ?? "");
    const method = String(body.method ?? application.paymentMethod ?? "");
    const amount = Number(body.amount);
    if (!paymentTypes.has(type) || !Number.isFinite(amount) || amount < 0) return NextResponse.json({ error: "Payment type and valid amount are required." }, { status: 400 });
    const fee = (await getFeeStructures(application.school)).find((record) => record.className === feeClassName(application.classOfAdmission, application.stream));
    const expected = feeAmount(type, fee);
    if (expected === null || Math.abs(expected - amount) > 0.009) return NextResponse.json({ error: `Amount must exactly match the configured ${type.toLowerCase()} fee (${expected ?? "not configured"}).` }, { status: 400 });
    if (["GPay", "Paytm", "PhonePe"].includes(method) && !String(body.utrReference ?? application.utrReference ?? "").trim()) return NextResponse.json({ error: "UTR reference is required for UPI payments." }, { status: 400 });
    const existingPayment = (await getPayments(application.school)).find((payment) => payment.applicationId === applicationId && payment.type === type && payment.status === "Pending");
    const approvedAt = new Date().toISOString();
    const paymentId = existingPayment?.paymentId ?? crypto.randomUUID();
    if (existingPayment) await updatePayment(paymentId, { amount: amount.toFixed(2), dueDate: String(body.dueDate ?? existingPayment.dueDate ?? ""), paidAt: approvedAt, method, utrReference: String(body.utrReference ?? application.utrReference ?? ""), status: "Approved", approvedBy: user.userId, statementLink: String(body.statementLink ?? existingPayment.statementLink ?? "") });
    else await appendPayment([paymentId, applicationId, "", application.school, type, amount.toFixed(2), String(body.dueDate ?? ""), approvedAt, method, String(body.utrReference ?? application.utrReference ?? ""), "Approved", user.userId, String(body.statementLink ?? ""), approvedAt]);
    return NextResponse.json({ ok: true, paymentId, status: "Approved" });
  }

  if (action === "reject-payment") {
    const type = String(body.type ?? "");
    if (!paymentTypes.has(type)) return NextResponse.json({ error: "Valid payment type is required." }, { status: 400 });
    const payment = (await getPayments(application.school)).find((item) => item.applicationId === applicationId && item.type === type && item.status === "Pending");
    if (!payment) return NextResponse.json({ error: "No pending payment submission was found." }, { status: 404 });
    await updatePayment(payment.paymentId, { status: "Rejected", approvedBy: user.userId });
    return NextResponse.json({ ok: true, paymentId: payment.paymentId, status: "Rejected" });
  }

  if (action === "assign") {
    const section = String(body.section ?? "").trim();
    const rollNumber = String(body.rollNumber ?? "").trim();
    if (!section || !rollNumber) return NextResponse.json({ error: "Section and roll number are required." }, { status: 400 });
    if (application.status !== "Approved") return NextResponse.json({ error: "Approve the student application before enrollment." }, { status: 400 });
    const admissionPayment = (await getPayments(application.school)).find((payment) => payment.applicationId === applicationId && payment.type === "Admission");
    if (!admissionPayment || admissionPayment.status !== "Approved") return NextResponse.json({ error: "Approve the admission payment before enrollment." }, { status: 400 });
    const existing = (await getStudentRecords()).find((record) => record.applicationId === applicationId);
    if (existing) return NextResponse.json({ error: "This application already has a student record." }, { status: 409 });
    const studentId = `PACB-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const password = String(application.dateOfBirth ?? "").trim();
    if (!password) return NextResponse.json({ error: "The application has no date of birth; update the application before creating a student login." }, { status: 400 });
    const studentUserId = crypto.randomUUID();
    const fee = (await getFeeStructures(application.school)).find((record) => record.className === feeClassName(application.classOfAdmission, application.stream));
    await appendUser({ userId: studentUserId, name: application.fullName, emailOrPhone: studentId, role: "Student", scope: application.school, status: "Active", passwordHash: hashPassword(password), approvedBy: user.userId, createdAt: new Date().toISOString() });
    await appendStudentRecord([studentId, applicationId, studentUserId, application.school, application.fullName, application.fatherName, application.classOfAdmission, application.stream, section, rollNumber, application.phone, "Active", fee?.admissionFee ?? "0", fee?.monthlyFee ?? "0", fee?.yearlyFee ?? "0", new Date().toISOString(), fee?.installment1 ?? "", fee?.installment2 ?? "", fee?.installment3 ?? ""]);
    await updatePayment(admissionPayment.paymentId, { studentId });
    await updateApplication(applicationId, { status: "Enrolled" });
    return NextResponse.json({ ok: true, studentId, initialPassword: "date of birth" });
  }

  if (action === "promote" || action === "demote") {
    const studentId = String(body.studentId ?? "");
    const toClass = String(body.toClass ?? "");
    if (!studentId || !admissionClasses.includes(toClass)) return NextResponse.json({ error: "Student ID and valid destination class are required." }, { status: 400 });
    const student = (await getStudentRecords()).find((record) => record.studentId === studentId);
    if (!student || !scopeMatches(user.scope, student.school)) return NextResponse.json({ error: "Student not found." }, { status: 404 });
    await updateStudentRecord(studentId, { classOfAdmission: toClass });
    return NextResponse.json({ ok: true, studentId, classOfAdmission: toClass, action });
  }

  return NextResponse.json({ error: "Unsupported application action." }, { status: 400 });
}
