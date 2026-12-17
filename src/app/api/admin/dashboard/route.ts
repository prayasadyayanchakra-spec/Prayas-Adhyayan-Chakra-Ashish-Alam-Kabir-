import { NextResponse } from "next/server";
import { canManageApplications, getSession } from "@/lib/auth";
import { getApplications, getExpenses, getFeeStructures, getPayments, getPayrollPayments, getStudentRecords, getUsers } from "@/lib/data";
import { feeClassName, isStreamFeeClass, organizations, scopeMatches } from "@/lib/organization";

function increment(target: Record<string, number>, key: string, amount = 1) {
  target[key] = (target[key] ?? 0) + amount;
}

function periodStart(range: string, today: Date) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (range === "today") return start;
  if (range === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return start;
  }
  if (range === "month") return new Date(today.getFullYear(), today.getMonth(), 1);
  if (range === "year") return new Date(today.getFullYear(), 0, 1);
  return new Date(0);
}

function dueForStudent(student: Record<string, string>, paidFees: Set<string>, today: Date) {
  const enrollment = new Date(student.createdAt || today);
  const start = Number.isNaN(enrollment.getTime()) ? new Date(today.getFullYear(), today.getMonth(), 1) : new Date(enrollment.getFullYear(), enrollment.getMonth(), 1);
  let total = 0;
  let current = new Date(start);
  while (current <= today) {
    const dueDate = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-10`;
    if (new Date(`${dueDate}T23:59:59`) <= today && !paidFees.has(`${student.studentId}|Monthly|${dueDate}`)) total += Number(student.monthlyFee) || 0;
    current.setMonth(current.getMonth() + 1);
  }
  for (let year = start.getFullYear(); year <= today.getFullYear(); year += 1) {
    const dueDate = `${year}-04-30`;
    if (new Date(`${dueDate}T23:59:59`) >= enrollment && new Date(`${dueDate}T23:59:59`) <= today && !paidFees.has(`${student.studentId}|Yearly|${dueDate}`)) total += Number(student.yearlyFee) || 0;
  }
  if (isStreamFeeClass(feeClassName(student.classOfAdmission, student.stream))) {
    for (const type of ["Installment 1", "Installment 2", "Installment 3"]) {
      if (!paidFees.has(`${student.studentId}|${type}|`)) {
        const key = type.toLowerCase().replace(" ", "");
        total += Number(student[key]) || 0;
      }
    }
  }
  return total;
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!user || !canManageApplications(user)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const range = new URL(request.url).searchParams.get("range") ?? "year";
  if (!["today", "week", "month", "year", "all"].includes(range)) return NextResponse.json({ error: "Invalid dashboard date range." }, { status: 400 });
  const [allApplications, allPayments, users, allStudents, allExpenses, allPayroll, allFees] = await Promise.all([getApplications(), getPayments(), getUsers(), getStudentRecords(), getExpenses(), getPayrollPayments(), getFeeStructures()]);
  const applications = user.role === "Superadmin" ? allApplications : allApplications.filter((application) => scopeMatches(user.scope, application.school));
  const payments = user.role === "Superadmin" ? allPayments : allPayments.filter((payment) => scopeMatches(user.scope, payment.scope));
  const students = (user.role === "Superadmin" ? allStudents : allStudents.filter((student) => scopeMatches(user.scope, student.school))).filter((student) => student.status === "Active");
  const expenses = (user.role === "Superadmin" ? allExpenses : allExpenses.filter((expense) => scopeMatches(user.scope, expense.scope))).filter((expense) => expense.status !== "Deleted");
  const payroll = user.role === "Superadmin" ? allPayroll : allPayroll.filter((entry) => scopeMatches(user.scope, entry.scope));
  const fees = user.role === "Superadmin" ? allFees : allFees.filter((fee) => scopeMatches(user.scope, fee.scope));
  const applicationStatuses: Record<string, number> = {};
  const paymentTypes: Record<string, number> = {};
  const cashByAdmin: Record<string, number> = {};
  const classPendingFees: Record<string, number> = {};
  const classCollection: Record<string, number> = {};
  const classCash: Record<string, number> = {};
  const classBank: Record<string, number> = {};
  const classExpenses: Record<string, number> = {};
  const userNames = new Map(users.map((candidate) => [candidate.userId, candidate.name]));
  const paidFees = new Set(payments.filter((payment) => payment.status === "Approved").map((payment) => `${payment.studentId}|${payment.type}|${payment.dueDate}`));
  const studentClasses = new Map(students.map((student) => [student.studentId, feeClassName(student.classOfAdmission, student.stream)]));
  const applicationClasses = new Map(applications.map((application) => [application.applicationId, feeClassName(application.classOfAdmission, application.stream)]));
  const today = new Date();
  const from = periodStart(range, today);
  const inRange = (value: string) => {
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed >= from && parsed <= today;
  };
  let collected = 0;
  let cashCollected = 0;
  let bankCollected = 0;
  let expensesTotal = 0;
  let cashExpenses = 0;
  let bankExpenses = 0;
  let payrollTotal = 0;
  let cashPayroll = 0;
  let bankPayroll = 0;
  for (const application of applications) increment(applicationStatuses, application.status || "Unknown");
  for (const payment of payments) {
    increment(paymentTypes, payment.type || "Other");
    if (payment.status === "Approved" && inRange(payment.paidAt || payment.createdAt)) {
      const amount = Number(payment.amount) || 0;
      collected += amount;
      const className = studentClasses.get(payment.studentId) ?? applicationClasses.get(payment.applicationId);
      if (className) {
        increment(classCollection, className, amount);
        increment(payment.method === "Cash" ? classCash : classBank, className, amount);
      }
      if (payment.method === "Cash") cashCollected += amount;
      else bankCollected += amount;
      if (payment.method === "Cash") { const approver = userNames.get(payment.approvedBy) ?? payment.approvedBy; increment(cashByAdmin, approver || "Pending admin", amount); }
    }
  }
  for (const expense of expenses) if (inRange(expense.expenseDate)) {
    const amount = Number(expense.amount) || 0;
    expensesTotal += amount;
    increment(classExpenses, expense.className || "General", amount);
    if (expense.paymentMethod === "Cash") cashExpenses += amount;
    else bankExpenses += amount;
  }
  for (const entry of payroll) if (inRange(entry.paidAt)) {
    const amount = Number(entry.amount) || 0;
    payrollTotal += amount;
    if (entry.paymentMethod === "Cash") cashPayroll += amount;
    else bankPayroll += amount;
  }
  const pendingTotal = students.reduce((sum, student) => {
    const amount = dueForStudent(student, paidFees, today);
    const key = feeClassName(student.classOfAdmission, student.stream);
    increment(classPendingFees, key, amount);
    return sum + amount;
  }, 0);
  const schoolFinance = organizations.filter((organization) => organization.kind === "school" && (user.role === "Superadmin" || (user.role === "SchoolAdmin" && scopeMatches(user.scope, organization.key)))).map((organization) => {
    const schoolStudents = students.filter((student) => scopeMatches(organization.key, student.school));
    const schoolPayments = payments.filter((payment) => scopeMatches(organization.key, payment.scope) && payment.status === "Approved" && inRange(payment.paidAt || payment.createdAt));
    const schoolExpenses = expenses.filter((expense) => scopeMatches(organization.key, expense.scope) && inRange(expense.expenseDate));
    const schoolPayroll = payroll.filter((entry) => scopeMatches(organization.key, entry.scope) && inRange(entry.paidAt));
    const collection = schoolPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
    const cash = schoolPayments.filter((payment) => payment.method === "Cash").reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
    const bank = collection - cash;
    const expenseTotal = schoolExpenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
    const payrollTotal = schoolPayroll.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
    const pending = schoolStudents.reduce((sum, student) => sum + dueForStudent(student, paidFees, today), 0);
    return { scope: organization.key, name: organization.name, students: schoolStudents.length, pending, collected: collection, cash, bank, expenses: expenseTotal + payrollTotal, netCash: cash - schoolExpenses.filter((expense) => expense.paymentMethod === "Cash").reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0) - schoolPayroll.filter((entry) => entry.paymentMethod === "Cash").reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0), netBank: bank - schoolExpenses.filter((expense) => expense.paymentMethod !== "Cash").reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0) - schoolPayroll.filter((entry) => entry.paymentMethod !== "Cash").reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0) };
  });
  const organizationAnalytics = user.role === "Superadmin" ? organizations.map((organization) => ({
    scope: organization.key,
    name: organization.name,
    kind: organization.kind,
    students: students.filter((student) => scopeMatches(organization.key, student.school)).length,
    feeStructures: fees.filter((fee) => scopeMatches(organization.key, fee.scope)).length,
  })) : [];
  return NextResponse.json({
    summary: { applications: applications.length, students: students.length, pending: applications.filter((application) => application.status === "Pending").length, pendingPayments: payments.filter((payment) => payment.status === "Pending").length, collected, cashCollected, bankCollected, pendingFees: pendingTotal, expenses: expensesTotal + payrollTotal, netCash: cashCollected - cashExpenses - cashPayroll, netBank: bankCollected - bankExpenses - bankPayroll },
    applicationStatuses, paymentTypes, cashByAdmin, classPendingFees, classCollection, classCash, classBank, classExpenses, schoolFinance, organizationAnalytics, range,
    administrators: users.filter((candidate) => ["Superadmin", "SchoolAdmin", "InitiativeAdmin"].includes(candidate.role)).map(({ passwordHash: _passwordHash, ...safe }) => safe),
  });
}
