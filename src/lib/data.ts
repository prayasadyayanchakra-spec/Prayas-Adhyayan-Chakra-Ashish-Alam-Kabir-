import "server-only";

import * as sheets from "@/lib/googleSheets";
import * as supabase from "@/lib/supabase";

function backend() {
  return supabase.isSupabaseConfigured() ? supabase : sheets;
}

export async function getUsers() { return backend().getUsers(); }
export async function appendUser(user: Parameters<typeof sheets.appendUser>[0]) { return backend().appendUser(user); }
export async function updateUser(userId: string, changes: Parameters<typeof sheets.updateUser>[1]) { return backend().updateUser(userId, changes); }
export async function getApplications() { return backend().getApplications(); }
export async function appendApplication(values: string[]) { return backend().appendApplication(values); }
export async function updateApplication(applicationId: string, changes: Record<string, string>) { return backend().updateApplication(applicationId, changes); }
export async function updateApplicationStatus(applicationId: string, status: string) { return backend().updateApplicationStatus(applicationId, status); }
export async function appendApplicationDetails(values: string[]) { return backend().appendApplicationDetails(values); }
export async function getApplicationDetails(applicationId?: string) { return backend().getApplicationDetails(applicationId); }
export async function getFeeStructures(scope?: string) { return backend().getFeeStructures(scope); }
export async function appendFeeStructure(values: string[]) { return backend().appendFeeStructure(values); }
export async function updateFeeStructure(feeId: string, changes: Record<string, string>) { return backend().updateFeeStructure(feeId, changes); }
export async function deleteFeeStructure(feeId: string) { return backend().deleteFeeStructure(feeId); }
export async function getNews(activeOnly = false) { return backend().getNews(activeOnly); }
export async function appendNews(values: string[]) { return backend().appendNews(values); }
export async function updateNews(newsId: string, changes: Record<string, string>) { return backend().updateNews(newsId, changes); }
export async function deleteNews(newsId: string) { return backend().deleteNews(newsId); }
export async function getFeatureFlags(scope?: string) { return backend().getFeatureFlags(scope); }
export async function updateFeatureFlag(featureKey: string, scope: string, changes: Record<string, string>) { return backend().updateFeatureFlag(featureKey, scope, changes); }
export async function getPayments(scope?: string) { return backend().getPayments(scope); }
export async function appendPayment(values: string[]) { return backend().appendPayment(values); }
export async function updatePayment(paymentId: string, changes: Record<string, string>) { return backend().updatePayment(paymentId, changes); }
export async function getStudentRecords(scope?: string) { return backend().getStudentRecords(scope); }
export async function appendStudentRecord(values: string[]) { return backend().appendStudentRecord(values); }
export async function updateStudentRecord(studentId: string, changes: Record<string, string>) { return backend().updateStudentRecord(studentId, changes); }
export async function getSubjects(scope?: string) { return backend().getSubjects(scope); }
export async function appendSubject(values: string[]) { return backend().appendSubject(values); }
export async function deleteSubject(subjectId: string) { return backend().deleteSubject(subjectId); }
export async function getTimetables(scope?: string) { return backend().getTimetables(scope); }
export async function appendTimetable(values: string[]) { return backend().appendTimetable(values); }
export async function updateTimetable(timetableId: string, changes: Record<string, string>) { return backend().updateTimetable(timetableId, changes); }
export async function deleteTimetable(timetableId: string) { return backend().deleteTimetable(timetableId); }
export async function getLeaveApplications(scope?: string) { return backend().getLeaveApplications(scope); }
export async function appendLeaveApplication(values: string[]) { return backend().appendLeaveApplication(values); }
export async function updateLeaveApplication(leaveId: string, changes: Record<string, string>) { return backend().updateLeaveApplication(leaveId, changes); }
export async function getAttendance(scope?: string) { return backend().getAttendance(scope); }
export async function upsertAttendance(values: string[]) { return backend().upsertAttendance(values); }
export async function getExpenses(scope?: string) { return backend().getExpenses(scope); }
export async function appendExpense(values: string[]) { return backend().appendExpense(values); }
export async function updateExpense(expenseId: string, changes: Record<string, string>) { return backend().updateExpense(expenseId, changes); }
export async function deleteExpense(expenseId: string) { return backend().deleteExpense(expenseId); }
export async function getSchoolNotifications(scope?: string) { return backend().getSchoolNotifications(scope); }
export async function appendSchoolNotification(values: string[]) { return backend().appendSchoolNotification(values); }
export async function updateSchoolNotification(notificationId: string, changes: Record<string, string>) { return backend().updateSchoolNotification(notificationId, changes); }
export async function deleteSchoolNotification(notificationId: string) { return backend().deleteSchoolNotification(notificationId); }
export async function getStaff(scope?: string) { return backend().getStaff(scope); }
export async function appendStaff(values: string[]) { return backend().appendStaff(values); }
export async function updateStaff(staffId: string, changes: Record<string, string>) { return backend().updateStaff(staffId, changes); }
export async function deleteStaff(staffId: string) { return backend().deleteStaff(staffId); }
export async function getPayrollPayments(scope?: string) { return backend().getPayrollPayments(scope); }
export async function appendPayrollPayment(values: string[]) { return backend().appendPayrollPayment(values); }
export async function getExams(scope?: string) { return backend().getExams(scope); }
export async function appendExam(values: string[]) { return backend().appendExam(values); }
export async function getMarks(examId?: string) { return backend().getMarks(examId); }
export async function upsertMark(values: string[]) { return backend().upsertMark(values); }
export async function appendPromotion(values: string[]) { return backend().appendPromotion(values); }
export async function appendBankStatement(values: string[]) { return backend().appendBankStatement(values); }
export async function getCatalogItems(scope?: string) { return backend().getCatalogItems(scope); }
export async function appendCatalogItem(values: string[]) { return backend().appendCatalogItem(values); }
export async function updateCatalogItem(itemId: string, changes: Record<string, string>) { return backend().updateCatalogItem(itemId, changes); }
export async function getMarketplaceOrders(scope?: string) { return backend().getMarketplaceOrders(scope); }
export async function appendMarketplaceOrder(values: string[]) { return backend().appendMarketplaceOrder(values); }
export async function updateMarketplaceOrder(orderId: string, changes: Record<string, string>) { return backend().updateMarketplaceOrder(orderId, changes); }
export async function getPrintRequests(scope?: string) { return backend().getPrintRequests(scope); }
export async function appendPrintRequest(values: string[]) { return backend().appendPrintRequest(values); }
export async function updatePrintRequest(requestId: string, changes: Record<string, string>) { return backend().updatePrintRequest(requestId, changes); }
export async function uploadApplicationDocuments(applicationId: string, school: string, files: File[]) { return backend().uploadApplicationDocuments(applicationId, school, files); }
export async function uploadBankStatement(statementId: string, scope: string, file: File) { return backend().uploadBankStatement(statementId, scope, file); }
export async function uploadPrintSubmission(requestId: string, scope: string, file: File) { return backend().uploadPrintSubmission(requestId, scope, file); }
