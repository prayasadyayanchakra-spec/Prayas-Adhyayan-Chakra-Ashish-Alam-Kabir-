import "server-only";

import { Readable } from "node:stream";
import { google } from "googleapis";
import { scopeMatches, scopeKey } from "@/lib/organization";

export type SheetUser = { userId: string; name: string; emailOrPhone: string; role: string; scope: string; status: string; passwordHash: string; approvedBy: string; createdAt: string; salary?: string };
export type SheetApplication = Record<string, string>;
export type SheetRecord = Record<string, string>;

const sheetHeaders: Record<string, string[]> = {
  Users: ["userId", "name", "emailOrPhone", "role", "scope", "status", "passwordHash", "approvedBy", "createdAt", "salary"],
  Applications: ["applicationId", "school", "fullName", "fatherName", "motherName", "dateOfBirth", "gender", "aadharNumber", "casteCategory", "classOfAdmission", "stream", "subjects", "phone", "fatherIncome", "motherIncome", "transport", "hostel", "paymentMethod", "utrReference", "documentLinks", "status", "submittedAt", "email", "address", "pinCode"],
  ApplicationDetails: ["applicationId", "lastInstitute", "examinationName", "board", "year", "rollNumber", "englishMarks", "milMarks", "mathematicsMarks", "scienceMarks", "socialScienceMarks", "electiveSubject", "electiveMarks", "averageMarks"],
  FeeStructures: ["feeId", "scope", "className", "admissionFee", "monthlyFee", "yearlyFee", "breakdownJson", "updatedBy", "updatedAt", "installment1", "installment2", "installment3", "instrument"],
  News: ["newsId", "title", "description", "date", "link", "image", "label", "category", "status", "createdBy", "createdAt", "updatedAt", "content", "scope"],
  FeatureFlags: ["featureKey", "scope", "enabled", "updatedBy", "updatedAt"],
  Payments: ["paymentId", "applicationId", "studentId", "scope", "type", "amount", "dueDate", "paidAt", "method", "utrReference", "status", "approvedBy", "statementLink", "createdAt"],
  StudentRecords: ["studentId", "applicationId", "userId", "school", "fullName", "fatherName", "classOfAdmission", "stream", "section", "rollNumber", "phone", "status", "admissionFee", "monthlyFee", "yearlyFee", "createdAt", "installment1", "installment2", "installment3"],
  Subjects: ["subjectId", "scope", "className", "subjectName", "createdBy", "createdAt"],
  Timetables: ["timetableId", "scope", "className", "section", "day", "period", "subject", "teacherId", "createdBy", "createdAt"],
  LeaveApplications: ["leaveId", "teacherId", "scope", "fromDate", "toDate", "reason", "status", "decidedBy", "createdAt"],
  Promotions: ["promotionId", "studentId", "scope", "fromClass", "toClass", "fromYear", "toYear", "action", "createdBy", "createdAt"],
  BankStatements: ["statementId", "scope", "fileLink", "uploadedBy", "uploadedAt"],
  CatalogItems: ["itemId", "scope", "category", "title", "description", "price", "stock", "image", "status", "createdBy", "createdAt", "updatedAt"],
  MarketplaceOrders: ["orderId", "scope", "itemId", "itemTitle", "quantity", "unitPrice", "totalAmount", "customerName", "email", "phone", "address", "status", "createdAt", "updatedAt", "fulfilledBy"],
  PrintRequests: ["requestId", "scope", "bookTitle", "author", "description", "quantity", "contactName", "email", "phone", "address", "fileLink", "status", "createdAt", "updatedAt", "handledBy"],
  Attendance: ["attendanceId", "studentId", "applicationId", "scope", "className", "section", "date", "status", "markedBy", "createdAt"],
  Expenses: ["expenseId", "scope", "className", "category", "description", "amount", "paymentMethod", "expenseDate", "createdBy", "createdAt", "updatedAt", "status"],
  SchoolNotifications: ["notificationId", "scope", "title", "description", "date", "link", "status", "createdBy", "createdAt", "updatedAt"],
  Staff: ["staffId", "scope", "name", "position", "salary", "phone", "status", "createdAt", "updatedAt"],
  PayrollPayments: ["payrollId", "staffId", "scope", "payPeriod", "amount", "paymentMethod", "paidAt", "reference", "recordedBy", "createdAt"],
  Exams: ["examId", "scope", "className", "title", "academicYear", "term", "examDate", "createdBy", "createdAt"],
  Marks: ["markId", "examId", "studentId", "subject", "maxMarks", "marksObtained", "remarks", "updatedBy", "updatedAt"],
};

const sheetsScope = ["https://www.googleapis.com/auth/spreadsheets"];

let sheetsClient: ReturnType<typeof google.sheets> | null = null;
let sheetsClientKey = "";

function spreadsheetId() {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID is not configured.");
  return id;
}

function getSheetsClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !privateKey) throw new Error("Google Sheets credentials are not configured.");
  const clientKey = `${email}\u0000${privateKey}`;
  if (sheetsClient && sheetsClientKey === clientKey) return sheetsClient;
  const auth = new google.auth.JWT({ email, key: privateKey, scopes: sheetsScope });
  sheetsClient = google.sheets({ version: "v4", auth });
  sheetsClientKey = clientKey;
  return sheetsClient;
}

function columnName(index: number) {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

async function withRetry<T>(operation: () => Promise<T>, attempts = 3) {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try { return await operation(); } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Google Sheets request failed.");
}

async function ensureSheet(sheetName: string) {
  const sheets = getSheetsClient();
  const id = spreadsheetId();
  const metadata = await sheets.spreadsheets.get({ spreadsheetId: id, fields: "sheets.properties(sheetId,title)" });
  let sheet = metadata.data.sheets?.find((item) => item.properties?.title === sheetName);
  if (!sheet) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ addSheet: { properties: { title: sheetName } } }] } });
    const refreshed = await sheets.spreadsheets.get({ spreadsheetId: id, fields: "sheets.properties(sheetId,title)" });
    sheet = refreshed.data.sheets?.find((item) => item.properties?.title === sheetName);
  }
  if (!sheet) throw new Error(`Unable to create or find ${sheetName} sheet.`);
  let header = (await sheets.spreadsheets.values.get({ spreadsheetId: id, range: `${sheetName}!1:1` })).data.values?.[0] ?? [];
  const expected = sheetHeaders[sheetName] ?? [];
  if (!header.length && expected.length) {
    await sheets.spreadsheets.values.update({ spreadsheetId: id, range: `${sheetName}!A1:${columnName(expected.length - 1)}1`, valueInputOption: "RAW", requestBody: { values: [expected] } });
    header = expected;
  } else if (header.length && expected.length) {
    const missingHeaders = expected.filter((item) => !header.includes(item));
    if (missingHeaders.length) {
      const firstColumn = columnName(header.length);
      const lastColumn = columnName(header.length + missingHeaders.length - 1);
      await sheets.spreadsheets.values.update({ spreadsheetId: id, range: `${sheetName}!${firstColumn}1:${lastColumn}1`, valueInputOption: "RAW", requestBody: { values: [missingHeaders] } });
      header = [...header, ...missingHeaders];
    }
  }
  return { sheets, id, sheetId: sheet.properties?.sheetId ?? 0, headers: header };
}

async function readRows(sheetName: string) {
  return withRetry(async () => {
    const { sheets, id } = await ensureSheet(sheetName);
    return (await sheets.spreadsheets.values.get({ spreadsheetId: id, range: `${sheetName}!A:AZ` })).data.values ?? [];
  });
}

function toRecords<T extends SheetRecord>(rows: string[][]) {
  const [headers = [], ...data] = rows;
  return data.filter((row) => row.some(Boolean)).map((row) => headers.reduce((record, header, index) => ({ ...record, [header]: row[index] ?? "" }), {} as T));
}

async function appendRow(sheetName: string, values: string[]) {
  const { sheets, id } = await ensureSheet(sheetName);
  return sheets.spreadsheets.values.append({ spreadsheetId: id, range: `${sheetName}!A:AZ`, valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS", requestBody: { values: [values] } });
}

async function findRow(sheetName: string, key: string, value: string) {
  const rows = await readRows(sheetName);
  const headers = rows[0] ?? [];
  const keyIndex = headers.indexOf(key);
  const rowIndex = rows.findIndex((row, index) => index > 0 && row[keyIndex] === value);
  return rowIndex < 1 ? null : { rows, headers, rowIndex };
}

async function updateRecord(sheetName: string, key: string, value: string, changes: Record<string, string>) {
  const found = await findRow(sheetName, key, value);
  if (!found) return false;
  return updateRow(sheetName, found.rows, found.headers, found.rowIndex, changes);
}

async function updateRow(sheetName: string, rows: string[][], headers: string[], rowIndex: number, changes: Record<string, string>) {
  const { sheets, id } = await ensureSheet(sheetName);
  const row = [...(rows[rowIndex] ?? [])];
  for (const [field, fieldValue] of Object.entries(changes)) {
    const index = headers.indexOf(field);
    if (index >= 0) row[index] = fieldValue;
  }
  const endColumn = columnName(Math.max(headers.length, row.length) - 1);
  await sheets.spreadsheets.values.update({ spreadsheetId: id, range: `${sheetName}!A${rowIndex + 1}:${endColumn}${rowIndex + 1}`, valueInputOption: "USER_ENTERED", requestBody: { values: [row] } });
  return true;
}

async function deleteRecord(sheetName: string, key: string, value: string) {
  const found = await findRow(sheetName, key, value);
  if (!found) return false;
  const { sheets, id, sheetId } = await ensureSheet(sheetName);
  await sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: found.rowIndex, endIndex: found.rowIndex + 1 } } }] } });
  return true;
}

export async function getUsers() { return toRecords<SheetUser>(await readRows("Users")); }
export async function appendUser(user: SheetUser) { return appendRow("Users", [user.userId, user.name, user.emailOrPhone, user.role, user.scope, user.status, user.passwordHash, user.approvedBy, user.createdAt, user.salary ?? "0"]); }
export async function updateUser(userId: string, changes: Partial<SheetUser>) { return updateRecord("Users", "userId", userId, changes as Record<string, string>); }

export async function getApplications() { return toRecords<SheetApplication>(await readRows("Applications")); }
export async function appendApplication(values: string[]) { return appendRow("Applications", values); }
export async function updateApplication(applicationId: string, changes: Record<string, string>) { return updateRecord("Applications", "applicationId", applicationId, changes); }
export async function updateApplicationStatus(applicationId: string, status: string) { return updateApplication(applicationId, { status }); }

export async function appendApplicationDetails(values: string[]) { return appendRow("ApplicationDetails", values); }
export async function getApplicationDetails(applicationId?: string) {
  const records = toRecords<SheetRecord>(await readRows("ApplicationDetails"));
  return applicationId ? records.find((record) => record.applicationId === applicationId) ?? null : records;
}

export async function getFeeStructures(scope?: string) {
  const records: SheetRecord[] = toRecords<SheetRecord>(await readRows("FeeStructures")).map((record): SheetRecord => ({
    ...record,
    installment1: record.installment1 || record.installment1Fee || "",
    installment2: record.installment2 || record.installment2Fee || "",
    installment3: record.installment3 || record.installment3Fee || "",
  }));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendFeeStructure(values: string[]) {
  const feeId = values[0] ?? "";
  const record: Record<string, string> = {
    feeId: values[0] ?? "",
    scope: values[1] ?? "",
    className: values[2] ?? "",
    admissionFee: values[3] ?? "",
    monthlyFee: values[4] ?? "",
    yearlyFee: values[5] ?? "",
    breakdownJson: values[6] ?? "",
    updatedBy: values[7] ?? "",
    updatedAt: values[8] ?? "",
    installment1: values[9] ?? "",
    installment2: values[10] ?? "",
    installment3: values[11] ?? "",
    instrument: values[12] ?? "",
  };
  return withRetry(async () => {
    if (feeId && (await getFeeStructures()).some((fee) => fee.feeId === feeId)) return;
    const { sheets, id, headers } = await ensureSheet("FeeStructures");
    const row = headers.map((header) => record[header] ?? "");
    return sheets.spreadsheets.values.append({ spreadsheetId: id, range: "FeeStructures!A:AZ", valueInputOption: "USER_ENTERED", insertDataOption: "INSERT_ROWS", requestBody: { values: [row] } });
  });
}
export async function updateFeeStructure(feeId: string, changes: Record<string, string>) { return updateRecord("FeeStructures", "feeId", feeId, changes); }
export async function deleteFeeStructure(feeId: string) { return deleteRecord("FeeStructures", "feeId", feeId); }

export async function getNews(activeOnly = false) {
  const records = toRecords<SheetRecord>(await readRows("News"));
  return activeOnly ? records.filter((record) => record.status !== "Deleted" && record.status !== "Hidden") : records;
}
export async function appendNews(values: string[]) { return appendRow("News", values); }
export async function updateNews(newsId: string, changes: Record<string, string>) { return updateRecord("News", "newsId", newsId, changes); }
export async function deleteNews(newsId: string) { return updateNews(newsId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getFeatureFlags(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("FeatureFlags"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function updateFeatureFlag(featureKey: string, scope: string, changes: Record<string, string>) {
  const rows = await readRows("FeatureFlags");
  const headers = rows[0] ?? [];
  const featureIndex = headers.indexOf("featureKey");
  const scopeIndex = headers.indexOf("scope");
  const rowIndex = rows.findIndex((row, index) => index > 0 && row[featureIndex] === featureKey && scopeKey(row[scopeIndex] ?? "") === scopeKey(scope));
  if (rowIndex > 0) return updateRow("FeatureFlags", rows, headers, rowIndex, { ...changes, scope, updatedAt: new Date().toISOString() });
  return appendRow("FeatureFlags", [featureKey, scopeKey(scope), changes.enabled ?? "false", changes.updatedBy ?? "", new Date().toISOString()]);
}

export async function getPayments(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Payments"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendPayment(values: string[]) { return appendRow("Payments", values); }
export async function updatePayment(paymentId: string, changes: Record<string, string>) { return updateRecord("Payments", "paymentId", paymentId, changes); }

export async function getStudentRecords(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("StudentRecords"));
  return scope ? records.filter((record) => scopeMatches(record.school, scope)) : records;
}
export async function appendStudentRecord(values: string[]) { return appendRow("StudentRecords", values); }
export async function updateStudentRecord(studentId: string, changes: Record<string, string>) { return updateRecord("StudentRecords", "studentId", studentId, changes); }

export async function getSubjects(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Subjects"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendSubject(values: string[]) { return appendRow("Subjects", values); }
export async function deleteSubject(subjectId: string) { return deleteRecord("Subjects", "subjectId", subjectId); }

export async function getTimetables(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Timetables"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendTimetable(values: string[]) { return appendRow("Timetables", values); }
export async function updateTimetable(timetableId: string, changes: Record<string, string>) { return updateRecord("Timetables", "timetableId", timetableId, changes); }
export async function deleteTimetable(timetableId: string) { return deleteRecord("Timetables", "timetableId", timetableId); }

export async function getLeaveApplications(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("LeaveApplications"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendLeaveApplication(values: string[]) { return appendRow("LeaveApplications", values); }
export async function updateLeaveApplication(leaveId: string, changes: Record<string, string>) { return updateRecord("LeaveApplications", "leaveId", leaveId, changes); }

export async function getAttendance(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Attendance"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function upsertAttendance(values: string[]) {
  const rows = await readRows("Attendance");
  const headers = rows[0] ?? [];
  const studentIndex = headers.indexOf("studentId");
  const dateIndex = headers.indexOf("date");
  const rowIndex = rows.findIndex((row, index) => index > 0 && row[studentIndex] === values[1] && row[dateIndex] === values[6]);
  if (rowIndex > 0) return updateRow("Attendance", rows, headers, rowIndex, Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  return appendRow("Attendance", values);
}
export async function getExpenses(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Expenses"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendExpense(values: string[]) { return appendRow("Expenses", values); }
export async function updateExpense(expenseId: string, changes: Record<string, string>) { return updateRecord("Expenses", "expenseId", expenseId, changes); }
export async function deleteExpense(expenseId: string) { return updateRecord("Expenses", "expenseId", expenseId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getSchoolNotifications(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("SchoolNotifications"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendSchoolNotification(values: string[]) { return appendRow("SchoolNotifications", values); }
export async function updateSchoolNotification(notificationId: string, changes: Record<string, string>) { return updateRecord("SchoolNotifications", "notificationId", notificationId, changes); }
export async function deleteSchoolNotification(notificationId: string) { return updateRecord("SchoolNotifications", "notificationId", notificationId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getStaff(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Staff"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendStaff(values: string[]) { return appendRow("Staff", values); }
export async function updateStaff(staffId: string, changes: Record<string, string>) { return updateRecord("Staff", "staffId", staffId, changes); }
export async function deleteStaff(staffId: string) { return updateRecord("Staff", "staffId", staffId, { status: "Deleted", updatedAt: new Date().toISOString() }); }

export async function getPayrollPayments(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("PayrollPayments"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendPayrollPayment(values: string[]) { return appendRow("PayrollPayments", values); }
export async function getExams(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("Exams"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendExam(values: string[]) { return appendRow("Exams", values); }
export async function getMarks(examId?: string) {
  const records = toRecords<SheetRecord>(await readRows("Marks"));
  return examId ? records.filter((record) => record.examId === examId) : records;
}
export async function upsertMark(values: string[]) {
  const rows = await readRows("Marks");
  const headers = rows[0] ?? [];
  const examIndex = headers.indexOf("examId");
  const studentIndex = headers.indexOf("studentId");
  const subjectIndex = headers.indexOf("subject");
  const rowIndex = rows.findIndex((row, index) => index > 0 && row[examIndex] === values[1] && row[studentIndex] === values[2] && row[subjectIndex] === values[3]);
  if (rowIndex > 0) return updateRow("Marks", rows, headers, rowIndex, Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  return appendRow("Marks", values);
}

export async function appendPromotion(values: string[]) { return appendRow("Promotions", values); }
export async function appendBankStatement(values: string[]) { return appendRow("BankStatements", values); }

export async function getCatalogItems(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("CatalogItems"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendCatalogItem(values: string[]) { return appendRow("CatalogItems", values); }
export async function updateCatalogItem(itemId: string, changes: Record<string, string>) { return updateRecord("CatalogItems", "itemId", itemId, changes); }

export async function getMarketplaceOrders(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("MarketplaceOrders"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendMarketplaceOrder(values: string[]) { return appendRow("MarketplaceOrders", values); }
export async function updateMarketplaceOrder(orderId: string, changes: Record<string, string>) { return updateRecord("MarketplaceOrders", "orderId", orderId, changes); }

export async function getPrintRequests(scope?: string) {
  const records = toRecords<SheetRecord>(await readRows("PrintRequests"));
  return scope ? records.filter((record) => scopeMatches(record.scope, scope)) : records;
}
export async function appendPrintRequest(values: string[]) { return appendRow("PrintRequests", values); }
export async function updatePrintRequest(requestId: string, changes: Record<string, string>) { return updateRecord("PrintRequests", "requestId", requestId, changes); }

async function authorizedAdminEmails(scope: string) {
  const users = await getUsers();
  return [...new Set(users.filter((user) => user.emailOrPhone.includes("@") && (user.role === "Superadmin" || ((user.role === "SchoolAdmin" || user.role === "InitiativeAdmin") && scopeMatches(user.scope, scope)))).map((user) => user.emailOrPhone))];
}

function configuredDriveFolderId() {
  const configured = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() ?? "";
  if (!configured) return "";
  return configured.match(/(?:\/folders\/|[?&]id=)([a-zA-Z0-9_-]+)/)?.[1] ?? configured;
}

function getDriveClient() {
  const oauthClientId = process.env.GOOGLE_DRIVE_OAUTH_CLIENT_ID?.trim() ?? "";
  const oauthClientSecret = process.env.GOOGLE_DRIVE_OAUTH_CLIENT_SECRET?.trim() ?? "";
  const oauthRefreshToken = process.env.GOOGLE_DRIVE_OAUTH_REFRESH_TOKEN?.trim() ?? "";
  const oauthConfigured = [oauthClientId, oauthClientSecret, oauthRefreshToken].some(Boolean);
  if (oauthConfigured) {
    if (!oauthClientId || !oauthClientSecret || !oauthRefreshToken) {
      throw new Error("Google Drive OAuth configuration is incomplete. Set GOOGLE_DRIVE_OAUTH_CLIENT_ID, GOOGLE_DRIVE_OAUTH_CLIENT_SECRET and GOOGLE_DRIVE_OAUTH_REFRESH_TOKEN.");
    }
    const auth = new google.auth.OAuth2(oauthClientId, oauthClientSecret);
    auth.setCredentials({ refresh_token: oauthRefreshToken });
    return google.drive({ version: "v3", auth });
  }

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !privateKey) throw new Error("Google Drive credentials are not configured.");
  const auth = new google.auth.JWT({ email, key: privateKey, scopes: ["https://www.googleapis.com/auth/drive"] });
  return google.drive({ version: "v3", auth });
}

async function uploadToDrive(folderName: string, scope: string, files: File[]) {
  const folderId = configuredDriveFolderId();
  if (!folderId) throw new Error("GOOGLE_DRIVE_FOLDER_ID is not configured.");
  const drive = getDriveClient();
  const folder = await drive.files.create({ supportsAllDrives: true, requestBody: { name: folderName, mimeType: "application/vnd.google-apps.folder", parents: [folderId] }, fields: "id,webViewLink" });
  if (!folder.data.id) throw new Error("Unable to create Drive folder.");
  for (const emailAddress of await authorizedAdminEmails(scope)) {
    try {
      await drive.permissions.create({ fileId: folder.data.id, supportsAllDrives: true, requestBody: { type: "user", role: "reader", emailAddress }, sendNotificationEmail: false });
    } catch (error) {
      console.warn("Unable to grant Drive access to an authorized admin; continuing with the upload.", {
        emailAddress,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const links: string[] = [];
  for (const file of files) {
    const uploaded = await drive.files.create({ supportsAllDrives: true, requestBody: { name: file.name, parents: [folder.data.id] }, media: { mimeType: file.type || "application/octet-stream", body: Readable.from(Buffer.from(await file.arrayBuffer())) }, fields: "webViewLink" });
    if (uploaded.data.webViewLink) links.push(uploaded.data.webViewLink);
  }
  return { folderLink: folder.data.webViewLink ?? "", links };
}

export async function uploadApplicationDocuments(applicationId: string, school: string, files: File[]) {
  return (await uploadToDrive(`Application ${applicationId}`, school, files)).links;
}

export async function uploadBankStatement(statementId: string, scope: string, file: File) {
  return uploadToDrive(`Bank statement ${statementId}`, scope, [file]);
}

export async function uploadPrintSubmission(requestId: string, scope: string, file: File) {
  return uploadToDrive(`Book print request ${requestId}`, scope, [file]);
}
