import { NextResponse } from "next/server";
import { canManageScope, getSession } from "@/lib/auth";
import { feeClassName } from "@/lib/organization";
import { appendBankStatement, appendPayment, getApplications, getFeeStructures, getPayments, updatePayment, uploadBankStatement } from "@/lib/data";

const allowedTypes = new Set(["application/pdf", "text/csv", "application/vnd.ms-excel", "image/jpeg", "image/png"]);

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !(user.role === "Superadmin" || user.role === "SchoolAdmin")) return NextResponse.json({ error: "Only superadmins and school admins can upload bank statements." }, { status: 403 });
  const form = await request.formData();
  const file = form.get("file");
  const applicationId = String(form.get("applicationId") ?? "");
  const type = String(form.get("type") ?? "");
  const amount = Number(form.get("amount"));
  const utrReference = String(form.get("utrReference") ?? "").trim();
  if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024 || !allowedTypes.has(file.type)) return NextResponse.json({ error: "Upload a PDF, CSV, JPG or PNG bank statement up to 10 MB." }, { status: 400 });
  if (!applicationId || !["Admission", "Monthly", "Yearly", "Installment 1", "Installment 2", "Installment 3"].includes(type) || !Number.isFinite(amount) || amount < 0 || !utrReference) return NextResponse.json({ error: "Application, fee type, amount and UTR reference are required." }, { status: 400 });
  const application = (await getApplications()).find((item) => item.applicationId === applicationId);
  if (!application || !canManageScope(user, application.school, false)) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (application.utrReference && application.utrReference.trim() !== utrReference) return NextResponse.json({ error: "UTR reference does not match the application." }, { status: 400 });
  const fee = (await getFeeStructures(application.school)).find((record) => record.className === feeClassName(application.classOfAdmission, application.stream));
  const feeKey = type === "Admission" ? "admissionFee" : type === "Monthly" ? "monthlyFee" : type === "Yearly" ? "yearlyFee" : type === "Installment 1" ? "installment1" : type === "Installment 2" ? "installment2" : "installment3";
  const expected = Number(fee?.[feeKey]);
  if (!Number.isFinite(expected) || Math.abs(expected - amount) > 0.009) return NextResponse.json({ error: `Amount must exactly match the configured ${type.toLowerCase()} fee.` }, { status: 400 });
  const statementId = crypto.randomUUID();
  const uploaded = await uploadBankStatement(statementId, application.school, file);
  await appendBankStatement([statementId, application.school, uploaded.folderLink || uploaded.links[0] || "", user.userId, new Date().toISOString()]);
  const approvedAt = new Date().toISOString();
  const existingPayment = (await getPayments(application.school)).find((payment) => payment.applicationId === applicationId && payment.type === type && payment.status === "Pending");
  const paymentId = existingPayment?.paymentId ?? crypto.randomUUID();
  if (existingPayment) await updatePayment(paymentId, { amount: amount.toFixed(2), paidAt: approvedAt, method: "Bank statement", utrReference, status: "Approved", approvedBy: user.userId, statementLink: uploaded.links.join(", ") });
  else await appendPayment([paymentId, applicationId, "", application.school, type, amount.toFixed(2), "", approvedAt, "Bank statement", utrReference, "Approved", user.userId, uploaded.links.join(", "), approvedAt]);
  return NextResponse.json({ ok: true, verified: true, paymentId, statementId });
}
