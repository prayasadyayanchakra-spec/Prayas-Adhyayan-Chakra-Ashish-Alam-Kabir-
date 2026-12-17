import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { scopeMatches, scopeKey } from "@/lib/organization";

export type SupabaseRecord = Record<string, string>;

let client: SupabaseClient | null = null;

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function supabaseClient() {
  if (!isSupabaseConfigured()) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.");
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

function toCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function fromCamel(value: string) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function toRecord(row: Record<string, unknown>): SupabaseRecord {
  const record: SupabaseRecord = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) record[toCamel(key)] = "";
    else if (typeof value === "object") record[toCamel(key)] = JSON.stringify(value);
    else record[toCamel(key)] = String(value);
  }
  return record;
}

async function read(table: string) {
  const { data, error } = await supabaseClient().from(table).select("*");
  if (error) throw error;
  return (data ?? []).map(toRecord);
}

async function insert(table: string, record: Record<string, unknown>) {
  const row = Object.fromEntries(Object.entries(record).map(([key, value]) => [fromCamel(key), value]));
  const { error } = await supabaseClient().from(table).insert(row);
  if (error) throw error;
}

async function update(table: string, idColumn: string, idValue: string, changes: Record<string, string>) {
  const row = Object.fromEntries(Object.entries(changes).map(([key, value]) => {
    const column = fromCamel(key);
    if (column === "breakdown_json") {
      return [column, JSON.parse(value)];
    }
    if (column === "enabled") return [column, value === "true"];
    return [column, value];
  }));
  const { data, error } = await supabaseClient().from(table).update(row).eq(fromCamel(idColumn), idValue).select(fromCamel(idColumn));
  if (error) throw error;
  return data.length > 0;
}

export async function getUsers() { return read("users"); }
export async function appendUser(user: SupabaseRecord) {
  await insert("users", { userId: user.userId, name: user.name, emailOrPhone: user.emailOrPhone, role: user.role, scope: user.scope, status: user.status, passwordHash: user.passwordHash, approvedBy: user.approvedBy, createdAt: user.createdAt, salary: user.salary || "0" });
}
export async function updateUser(userId: string, changes: Partial<SupabaseRecord>) { return update("users", "userId", userId, changes as Record<string, string>); }

export async function getApplications() { return read("applications"); }
export async function appendApplication(values: string[]) {
  await insert("applications", {
    applicationId: values[0], school: values[1], fullName: values[2], fatherName: values[3], motherName: values[4], dateOfBirth: values[5], gender: values[6], aadharNumber: values[7], casteCategory: values[8], classOfAdmission: values[9], stream: values[10], subjects: values[11], phone: values[12], fatherIncome: values[13], motherIncome: values[14], transport: values[15], hostel: values[16], paymentMethod: values[17], utrReference: values[18], documentLinks: values[19], status: values[20], submittedAt: values[21], email: values[22], address: values[23], pinCode: values[24],
  });
}
export async function updateApplication(applicationId: string, changes: Record<string, string>) { return update("applications", "applicationId", applicationId, changes); }
export async function updateApplicationStatus(applicationId: string, status: string) { return updateApplication(applicationId, { status }); }

export async function appendApplicationDetails(values: string[]) {
  await insert("application_details", { applicationId: values[0], lastInstitute: values[1], examinationName: values[2], board: values[3], year: values[4], rollNumber: values[5], englishMarks: values[6], milMarks: values[7], mathematicsMarks: values[8], scienceMarks: values[9], socialScienceMarks: values[10], electiveSubject: values[11], electiveMarks: values[12], averageMarks: values[13] });
}
export async function getApplicationDetails(applicationId?: string) {
  const records = await read("application_details");
  return applicationId ? records.find((record) => record.applicationId === applicationId) ?? null : records;
}

export async function getFeeStructures(scope?: string) {
  const records = await read("fee_structures");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendFeeStructure(values: string[]) {
  const existing = await getFeeStructures();
  if (values[0] && existing.some((fee) => fee.feeId === values[0])) return;
  await insert("fee_structures", { feeId: values[0], scope: values[1], className: values[2], admissionFee: values[3], monthlyFee: values[4], yearlyFee: values[5], breakdownJson: values[6] ? JSON.parse(values[6]) : {}, updatedBy: values[7], updatedAt: values[8], installment1: values[9], installment2: values[10], installment3: values[11], instrument: values[12] });
}
export async function updateFeeStructure(feeId: string, changes: Record<string, string>) {
  if (changes.breakdownJson) changes = { ...changes, breakdownJson: changes.breakdownJson };
  return update("fee_structures", "feeId", feeId, changes);
}
export async function deleteFeeStructure(feeId: string) {
  const { error } = await supabaseClient().from("fee_structures").delete().eq("fee_id", feeId);
  if (error) throw error;
  return true;
}

export async function getNews(activeOnly = false) {
  const records = await read("news");
  return activeOnly ? records.filter((record) => record.status !== "Deleted" && record.status !== "Hidden") : records;
}
export async function appendNews(values: string[]) { await insert("news", { newsId: values[0], title: values[1], description: values[2], date: values[3], link: values[4], image: values[5], label: values[6], category: values[7], status: values[8], createdBy: values[9], createdAt: values[10], updatedAt: values[11], content: values[12], scope: values[13] || "All" }); }
export async function updateNews(newsId: string, changes: Record<string, string>) { return update("news", "newsId", newsId, changes); }
export async function deleteNews(newsId: string) { return updateNews(newsId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getFeatureFlags(scope?: string) {
  const records = await read("feature_flags");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function updateFeatureFlag(featureKey: string, scope: string, changes: Record<string, string>) {
  const normalizedScope = scopeKey(scope);
  const enabled = changes.enabled === "true";
  const { error } = await supabaseClient().from("feature_flags").upsert({ feature_key: featureKey, scope: normalizedScope, enabled, updated_by: changes.updatedBy ?? "", updated_at: new Date().toISOString() }, { onConflict: "feature_key,scope" });
  if (error) throw error;
}

export async function getPayments(scope?: string) {
  const records = await read("payments");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendPayment(values: string[]) { await insert("payments", { paymentId: values[0], applicationId: values[1], studentId: values[2], scope: values[3], type: values[4], amount: values[5], dueDate: values[6], paidAt: values[7], method: values[8], utrReference: values[9], status: values[10], approvedBy: values[11], statementLink: values[12], createdAt: values[13] }); }
export async function updatePayment(paymentId: string, changes: Record<string, string>) { return update("payments", "paymentId", paymentId, changes); }

export async function getStudentRecords(scope?: string) {
  const records = await read("student_records");
  return scope ? records.filter((record) => scopeMatches(record.school, scope)) : records;
}
export async function appendStudentRecord(values: string[]) { await insert("student_records", { studentId: values[0], applicationId: values[1], userId: values[2], school: values[3], fullName: values[4], fatherName: values[5], classOfAdmission: values[6], stream: values[7], section: values[8], rollNumber: values[9], phone: values[10], status: values[11], admissionFee: values[12], monthlyFee: values[13], yearlyFee: values[14], createdAt: values[15], installment1: values[16], installment2: values[17], installment3: values[18] }); }
export async function updateStudentRecord(studentId: string, changes: Record<string, string>) { return update("student_records", "studentId", studentId, changes); }

export async function getSubjects(scope?: string) { const records = await read("subjects"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendSubject(values: string[]) { await insert("subjects", { subjectId: values[0], scope: values[1], className: values[2], subjectName: values[3], createdBy: values[4], createdAt: values[5] }); }

export async function getTimetables(scope?: string) { const records = await read("timetables"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendTimetable(values: string[]) { await insert("timetables", { timetableId: values[0], scope: values[1], className: values[2], section: values[3], day: values[4], period: values[5], subject: values[6], teacherId: values[7], createdBy: values[8], createdAt: values[9] }); }
export async function updateTimetable(timetableId: string, changes: Record<string, string>) { return update("timetables", "timetableId", timetableId, changes); }
export async function deleteTimetable(timetableId: string) {
  const { error } = await supabaseClient().from("timetables").delete().eq("timetable_id", timetableId);
  if (error) throw error;
  return true;
}
export async function deleteSubject(subjectId: string) {
  const { error } = await supabaseClient().from("subjects").delete().eq("subject_id", subjectId);
  if (error) throw error;
  return true;
}

export async function getLeaveApplications(scope?: string) { const records = await read("leave_applications"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendLeaveApplication(values: string[]) { await insert("leave_applications", { leaveId: values[0], teacherId: values[1], scope: values[2], fromDate: values[3], toDate: values[4], reason: values[5], status: values[6], decidedBy: values[7], createdAt: values[8] }); }
export async function updateLeaveApplication(leaveId: string, changes: Record<string, string>) { return update("leave_applications", "leaveId", leaveId, changes); }

export async function getAttendance(scope?: string) {
  const records: SupabaseRecord[] = (await read("attendance")).map((record) => ({ ...record, date: record.attendanceDate }));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function upsertAttendance(values: string[]) {
  const { error } = await supabaseClient().from("attendance").upsert({
    attendance_id: values[0], student_id: values[1], application_id: values[2], scope: values[3], class_name: values[4], section: values[5], attendance_date: values[6], status: values[7], marked_by: values[8], created_at: values[9],
  }, { onConflict: "student_id,attendance_date" });
  if (error) throw error;
}
export async function getExpenses(scope?: string) {
  const records = await read("expenses");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendExpense(values: string[]) { await insert("expenses", { expenseId: values[0], scope: values[1], className: values[2], category: values[3], description: values[4], amount: values[5], paymentMethod: values[6], expenseDate: values[7], createdBy: values[8], createdAt: values[9], updatedAt: values[10], status: values[11] || "Active" }); }
export async function updateExpense(expenseId: string, changes: Record<string, string>) { return update("expenses", "expenseId", expenseId, changes); }
export async function deleteExpense(expenseId: string) { return updateExpense(expenseId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getSchoolNotifications(scope?: string) {
  const records = await read("school_notifications");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendSchoolNotification(values: string[]) { await insert("school_notifications", { notificationId: values[0], scope: values[1], title: values[2], description: values[3], date: values[4], link: values[5], status: values[6], createdBy: values[7], createdAt: values[8], updatedAt: values[9] }); }
export async function updateSchoolNotification(notificationId: string, changes: Record<string, string>) { return update("school_notifications", "notificationId", notificationId, changes); }
export async function deleteSchoolNotification(notificationId: string) { return updateSchoolNotification(notificationId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getStaff(scope?: string) {
  const records = await read("staff_records");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendStaff(values: string[]) { await insert("staff_records", { staffId: values[0], scope: values[1], name: values[2], position: values[3], salary: values[4], phone: values[5], status: values[6], createdAt: values[7], updatedAt: values[8] }); }
export async function updateStaff(staffId: string, changes: Record<string, string>) { return update("staff_records", "staffId", staffId, changes); }
export async function deleteStaff(staffId: string) { return updateStaff(staffId, { status: "Deleted", updatedAt: new Date().toISOString() }); }
export async function getPayrollPayments(scope?: string) {
  const records = await read("payroll_payments");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendPayrollPayment(values: string[]) { await insert("payroll_payments", { payrollId: values[0], staffId: values[1], scope: values[2], payPeriod: values[3], amount: values[4], paymentMethod: values[5], paidAt: values[6], reference: values[7], recordedBy: values[8], createdAt: values[9] }); }
export async function getExams(scope?: string) {
  const records = await read("exams");
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendExam(values: string[]) { await insert("exams", { examId: values[0], scope: values[1], className: values[2], title: values[3], academicYear: values[4], term: values[5], examDate: values[6], createdBy: values[7], createdAt: values[8] }); }
export async function getMarks(examId?: string) {
  const records = await read("marks");
  return examId ? records.filter((record) => record.examId === examId) : records;
}
export async function upsertMark(values: string[]) {
  const { error } = await supabaseClient().from("marks").upsert({
    mark_id: values[0], exam_id: values[1], student_id: values[2], subject: values[3], max_marks: values[4], marks_obtained: values[5], remarks: values[6], updated_by: values[7], updated_at: values[8],
  }, { onConflict: "exam_id,student_id,subject" });
  if (error) throw error;
}

export async function appendPromotion(values: string[]) { await insert("promotions", { promotionId: values[0], studentId: values[1], scope: values[2], fromClass: values[3], toClass: values[4], fromYear: values[5], toYear: values[6], action: values[7], createdBy: values[8], createdAt: values[9] }); }
export async function appendBankStatement(values: string[]) { await insert("bank_statements", { statementId: values[0], scope: values[1], fileLink: values[2], uploadedBy: values[3], uploadedAt: values[4] }); }

export async function getCatalogItems(scope?: string) { const records = await read("catalog_items"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendCatalogItem(values: string[]) { await insert("catalog_items", { itemId: values[0], scope: values[1], category: values[2], title: values[3], description: values[4], price: values[5], stock: Number(values[6]), image: values[7], status: values[8], createdBy: values[9], createdAt: values[10], updatedAt: values[11] }); }
export async function updateCatalogItem(itemId: string, changes: Record<string, string>) { return update("catalog_items", "itemId", itemId, changes); }

export async function getMarketplaceOrders(scope?: string) { const records = await read("marketplace_orders"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendMarketplaceOrder(values: string[]) { await insert("marketplace_orders", { orderId: values[0], scope: values[1], itemId: values[2], itemTitle: values[3], quantity: Number(values[4]), unitPrice: values[5], totalAmount: values[6], customerName: values[7], email: values[8], phone: values[9], address: values[10], status: values[11], createdAt: values[12], updatedAt: values[13], fulfilledBy: values[14] }); }
export async function updateMarketplaceOrder(orderId: string, changes: Record<string, string>) { return update("marketplace_orders", "orderId", orderId, changes); }

export async function getPrintRequests(scope?: string) { const records = await read("print_requests"); return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records; }
export async function appendPrintRequest(values: string[]) { await insert("print_requests", { requestId: values[0], scope: values[1], bookTitle: values[2], author: values[3], description: values[4], quantity: Number(values[5]), contactName: values[6], email: values[7], phone: values[8], address: values[9], fileLink: values[10], status: values[11], createdAt: values[12], updatedAt: values[13], handledBy: values[14] }); }
export async function updatePrintRequest(requestId: string, changes: Record<string, string>) { return update("print_requests", "requestId", requestId, changes); }

async function uploadFiles(folderName: string, files: File[]) {
  const bucket = "pacb-files";
  const links: string[] = [];
  for (const file of files) {
    const path = `${folderName}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9_.-]/g, "_")}`;
    const { error } = await supabaseClient().storage.from(bucket).upload(path, await file.arrayBuffer(), { contentType: file.type || "application/octet-stream", upsert: false });
    if (error) throw error;
    const { data, error: signedUrlError } = await supabaseClient().storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 365);
    if (signedUrlError) throw signedUrlError;
    links.push(data.signedUrl);
  }
  return links;
}

export async function uploadApplicationDocuments(applicationId: string, school: string, files: File[]) {
  return uploadFiles(`applications/${school}/${applicationId}`, files);
}
export async function uploadBankStatement(statementId: string, scope: string, file: File) {
  const links = await uploadFiles(`bank-statements/${scope}/${statementId}`, [file]);
  return { folderLink: links[0] ?? "", links };
}
export async function uploadPrintSubmission(requestId: string, scope: string, file: File) {
  const links = await uploadFiles(`print-requests/${scope}/${requestId}`, [file]);
  return { folderLink: links[0] ?? "", links };
}
