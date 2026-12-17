import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { appendPayment, getPayments, getStudentRecords } from "@/lib/data";
import { feeClassName, isStreamFeeClass } from "@/lib/organization";

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || user.role !== "Student") return NextResponse.json({ error: "Student access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const type = String(body.type ?? "");
  const method = String(body.method ?? "");
  const utrReference = String(body.utrReference ?? "").trim();
  if (!["Monthly", "Yearly", "Installment 1", "Installment 2", "Installment 3"].includes(type) || !["GPay", "Paytm", "PhonePe", "Cash"].includes(method)) return NextResponse.json({ error: "Valid fee type and payment method are required." }, { status: 400 });
  if (method !== "Cash" && !utrReference) return NextResponse.json({ error: "UTR reference is required for UPI payments." }, { status: 400 });
  const student = (await getStudentRecords()).find((record) => record.userId === user.userId);
  if (!student) return NextResponse.json({ error: "Student record is not available." }, { status: 404 });
  const streamFee = isStreamFeeClass(feeClassName(student.classOfAdmission, student.stream));
  if ((streamFee && !["Yearly", "Installment 1", "Installment 2", "Installment 3"].includes(type)) || (!streamFee && !["Monthly", "Yearly"].includes(type))) return NextResponse.json({ error: "This fee type is not available for your class." }, { status: 400 });
  const feeKey = type === "Monthly" ? "monthlyFee" : type === "Yearly" ? "yearlyFee" : type === "Installment 1" ? "installment1" : type === "Installment 2" ? "installment2" : "installment3";
  const amount = Number(student[feeKey]);
  if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "The fee is not configured for this student." }, { status: 400 });
  const now = new Date();
  const dueDate = type === "Monthly" ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-10` : type === "Yearly" ? `${now.getFullYear()}-04-30` : "";
  const payments = await getPayments(student.school);
  if (payments.some((payment) => payment.studentId === student.studentId && payment.type === type && payment.status === "Approved" && (type.startsWith("Installment") || payment.dueDate === dueDate))) return NextResponse.json({ error: "This fee has already been paid." }, { status: 409 });
  if (payments.some((payment) => payment.studentId === student.studentId && payment.type === type && payment.status === "Pending" && payment.dueDate === dueDate)) return NextResponse.json({ error: "A payment for this fee is already awaiting approval." }, { status: 409 });
  await appendPayment([crypto.randomUUID(), student.applicationId, student.studentId, student.school, type, amount.toFixed(2), dueDate, "", method, utrReference, "Pending", "", "", now.toISOString()]);
  return NextResponse.json({ ok: true, status: "Pending", amount });
}
