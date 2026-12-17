"use client";

import { FormEvent, useEffect, useState } from "react";
import { admissionClasses, organizations } from "@/lib/organization";

type Session = { userId: string; name: string; role: "Superadmin" | "SchoolAdmin" | "Teacher" | "InitiativeAdmin"; scope: string };
type Row = Record<string, string>;

const schools = organizations.filter((organization) => organization.kind === "school");
const today = new Date().toISOString().slice(0, 10);

async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const text = await response.text();
  let data: Record<string, any> = {};
  if (text) {
    try { data = JSON.parse(text) as Record<string, any>; } catch { throw new Error(`Invalid response from ${url}.`); }
  }
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

function scopeUrl(scope: string) {
  return `?scope=${encodeURIComponent(scope)}`;
}

export default function SchoolManagement({ section, session }: { section: string; session: Session }) {
  const [scope, setScope] = useState(session.scope);
  const [data, setData] = useState<Record<string, any>>({});
  const [date, setDate] = useState(today);
  const [className, setClassName] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState<Record<string, string>>({});
  const [expenseForm, setExpenseForm] = useState({ className: "", category: "", description: "", amount: "", paymentMethod: "Cash", expenseDate: today });
  const [notificationForm, setNotificationForm] = useState({ title: "", description: "", date: today, link: "" });
  const [staffForm, setStaffForm] = useState({ name: "", position: "", salary: "", phone: "" });
  const [payrollForm, setPayrollForm] = useState({ staffId: "", payPeriod: new Date().toISOString().slice(0, 7), amount: "", paymentMethod: "Bank", paidAt: today, reference: "" });
  const [examForm, setExamForm] = useState({ className: "V", title: "", academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`, term: "", examDate: today });
  const [markForm, setMarkForm] = useState({ examId: "", studentId: "", subject: "", maxMarks: "100", marksObtained: "", remarks: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (session.role !== "Superadmin") setScope(session.scope);
  }, [session]);

  useEffect(() => {
    let active = true;
    async function load() {
      setError("");
      try {
        const query = scopeUrl(scope);
        let result: Record<string, any> = {};
        if (section === "attendance") {
          const filters = new URLSearchParams({ scope, date });
          if (className) filters.set("className", className);
          if (className && sectionName) filters.set("section", sectionName);
          result = await request(`/api/admin/operations?kind=attendance&${filters.toString()}`);
        } else if (section === "timetable") {
          result = await request(`/api/admin/operations?kind=timetable${session.role === "Superadmin" ? query : ""}`);
        } else if (section === "expenses") {
          result = await request(`/api/admin/expenses${query}`);
        } else if (section === "notifications") {
          result = await request(`/api/school/notifications${query}`);
        } else if (section === "staff") {
          result = await request(`/api/admin/staff${query}`);
        } else if (section === "marks") {
          result = await request(`/api/admin/marks${query}`);
        }
        if (active) {
          setData(result);
          if (section === "attendance") setAttendanceStatus({});
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load records.");
      }
    }
    load();
    return () => { active = false; };
  }, [section, scope, date, className, sectionName, session.role, refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, url: string, body: Record<string, unknown>, success: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, ...body }) });
      setMessage(success);
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save record.");
    } finally {
      setBusy(false);
    }
  }

  async function patch(url: string, body: Record<string, unknown>, success: string) {
    setError("");
    setMessage("");
    try {
      await request(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setMessage(success);
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update record.");
    }
  }

  function scopePicker() {
    if (session.role !== "Superadmin") return null;
    return <label className="field management-scope"><span>School</span><select value={scope} onChange={(event) => setScope(event.target.value)}>{schools.map((school) => <option key={school.key} value={school.key}>{school.name}</option>)}</select></label>;
  }

  if (section === "attendance") {
    const records = data.students as Row[] | undefined;
    const currentAttendance = data.attendance as Row[] | undefined;
    const sections = Array.from(new Set((records ?? []).map((student) => student.section).filter(Boolean))).sort();
    return <section className="admin-content"><section className="admin-panel"><h2>Class <em>attendance</em></h2>{scopePicker()}<div className="admin-form"><select value={className} onChange={(event) => { setClassName(event.target.value); setSectionName(""); }}><option value="">Select class</option>{admissionClasses.map((item) => <option key={item}>{item}</option>)}</select><select value={sectionName} onChange={(event) => setSectionName(event.target.value)} disabled={!className}><option value="">Select section</option>{sections.map((item) => <option key={item}>{item}</option>)}</select><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>{error && <p className="login-error">{error}</p>}{message && <p className="admin-success">{message}</p>}{className && sectionName && records && <form onSubmit={(event) => {
      const attendance = records.map((student) => ({ studentId: student.studentId, status: attendanceStatus[student.studentId] ?? currentAttendance?.find((entry) => entry.studentId === student.studentId)?.status ?? "" }));
      if (attendance.some((entry) => !entry.status)) { event.preventDefault(); setError("Set an attendance status for every listed student."); return; }
      void submit(event, "/api/admin/operations", { kind: "attendance", className, section: sectionName, date, records: attendance }, "Attendance saved.");
    }}><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>Roll</th><th>Status</th></tr></thead><tbody>{records.map((student) => {
      const saved = currentAttendance?.find((entry) => entry.studentId === student.studentId)?.status ?? "";
      return <tr key={student.studentId}><td>{student.fullName}<small>{student.studentId}</small></td><td>{student.rollNumber}</td><td><select required value={attendanceStatus[student.studentId] ?? saved} onChange={(event) => setAttendanceStatus((current) => ({ ...current, [student.studentId]: event.target.value }))}><option value="">Choose status</option>{["Present", "Absent", "Late", "Excused"].map((status) => <option key={status}>{status}</option>)}</select></td></tr>;
    })}{!records.length && <tr><td colSpan={3}>No active students in this class and section.</td></tr>}</tbody></table></div>{records.length > 0 && <button className="button button-dark" disabled={busy}>Save attendance</button>}</form>}</section></section>;
  }

  if (section === "timetable") return <section className="admin-content"><section className="admin-panel"><h2>My weekly <em>timetable</em></h2>{scopePicker()}{error && <p className="login-error">{error}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Day</th><th>Period</th><th>Class</th><th>Section</th><th>Subject</th></tr></thead><tbody>{(data.timetable as Row[] ?? []).map((entry) => <tr key={entry.timetableId}><td>{entry.day}</td><td>{entry.period}</td><td>{entry.className}</td><td>{entry.section || "All"}</td><td>{entry.subject}</td></tr>)}{!data.timetable?.length && <tr><td colSpan={5}>No timetable entries assigned to this teacher.</td></tr>}</tbody></table></div></section></section>;

  if (section === "expenses") return <section className="admin-content"><section className="admin-panel"><h2>Record school <em>expense</em></h2>{scopePicker()}<form className="admin-form admin-form-wide" onSubmit={(event) => submit(event, "/api/admin/expenses", expenseForm, "Expense recorded.")}><input placeholder="Category" required value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value })} /><input placeholder="Description" value={expenseForm.description} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })} /><input placeholder="Class (optional)" value={expenseForm.className} onChange={(event) => setExpenseForm({ ...expenseForm, className: event.target.value })} /><input type="number" min="0.01" step="0.01" placeholder="Amount" required value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })} /><select value={expenseForm.paymentMethod} onChange={(event) => setExpenseForm({ ...expenseForm, paymentMethod: event.target.value })}><option>Cash</option><option>Bank</option></select><input type="date" value={expenseForm.expenseDate} onChange={(event) => setExpenseForm({ ...expenseForm, expenseDate: event.target.value })} /><button className="button button-dark" disabled={busy}>Add expense</button></form>{error && <p className="login-error">{error}</p>}{message && <p className="admin-success">{message}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Category</th><th>Class</th><th>Amount</th><th>Method</th><th>Description</th><th>Action</th></tr></thead><tbody>{(data.expenses as Row[] ?? []).map((expense) => <tr key={expense.expenseId}><td>{expense.expenseDate}</td><td>{expense.category}</td><td>{expense.className || "—"}</td><td>₹{Number(expense.amount).toLocaleString("en-IN")}</td><td>{expense.paymentMethod}</td><td>{expense.description}</td><td><button type="button" onClick={() => { const amount = window.prompt("Amount", expense.amount); if (amount === null) return; const category = window.prompt("Category", expense.category); if (category === null) return; const description = window.prompt("Description", expense.description); if (description !== null) void patch("/api/admin/expenses", { expenseId: expense.expenseId, amount, category, description }, "Expense updated."); }}>Edit</button><button type="button" onClick={() => patch("/api/admin/expenses", { expenseId: expense.expenseId, action: "delete" }, "Expense removed from totals.")}>Delete</button></td></tr>)}{!data.expenses?.length && <tr><td colSpan={7}>No expenses recorded.</td></tr>}</tbody></table></div></section></section>;

  if (section === "notifications") return <section className="admin-content"><section className="admin-panel"><h2>School <em>notifications</em></h2>{scopePicker()}<form className="admin-form" onSubmit={(event) => submit(event, "/api/school/notifications", notificationForm, "Notification published.")}><input placeholder="Title" required value={notificationForm.title} onChange={(event) => setNotificationForm({ ...notificationForm, title: event.target.value })} /><input type="date" value={notificationForm.date} onChange={(event) => setNotificationForm({ ...notificationForm, date: event.target.value })} /><textarea className="catalog-description" placeholder="Description" value={notificationForm.description} onChange={(event) => setNotificationForm({ ...notificationForm, description: event.target.value })} /><input placeholder="Link (optional)" value={notificationForm.link} onChange={(event) => setNotificationForm({ ...notificationForm, link: event.target.value })} /><button className="button button-dark" disabled={busy}>Publish</button></form>{error && <p className="login-error">{error}</p>}{message && <p className="admin-success">{message}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Title</th><th>Description</th><th>Action</th></tr></thead><tbody>{(data.notifications as Row[] ?? []).map((notification) => <tr key={notification.notificationId}><td>{notification.date}</td><td>{notification.title}</td><td>{notification.description}</td><td><button type="button" onClick={() => { const title = window.prompt("Notification title", notification.title); if (title === null) return; const description = window.prompt("Description", notification.description); if (description === null) return; const date = window.prompt("Date (YYYY-MM-DD)", notification.date); if (date === null) return; const link = window.prompt("Link", notification.link); if (link !== null) void patch("/api/school/notifications", { notificationId: notification.notificationId, title, description, date, link }, "Notification updated."); }}>Edit</button><button type="button" onClick={() => patch("/api/school/notifications", { notificationId: notification.notificationId, action: "delete" }, "Notification deleted.")}>Delete</button></td></tr>)}{!data.notifications?.length && <tr><td colSpan={4}>No active school notifications.</td></tr>}</tbody></table></div></section></section>;

  if (section === "staff")   return <section className="admin-content"><section className="admin-panel"><h2>Staff & <em>payroll</em></h2>{scopePicker()}<form className="admin-form admin-form-wide" onSubmit={(event) => submit(event, "/api/admin/staff", { action: "staff", ...staffForm }, "Staff member added.")}><input placeholder="Name" required value={staffForm.name} onChange={(event) => setStaffForm({ ...staffForm, name: event.target.value })} /><input placeholder="Position" required value={staffForm.position} onChange={(event) => setStaffForm({ ...staffForm, position: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Monthly salary" required value={staffForm.salary} onChange={(event) => setStaffForm({ ...staffForm, salary: event.target.value })} /><input placeholder="Phone" value={staffForm.phone} onChange={(event) => setStaffForm({ ...staffForm, phone: event.target.value })} /><button className="button button-dark" disabled={busy}>Add staff</button></form><h3>Record salary payment</h3><form className="admin-form admin-form-wide" onSubmit={(event) => submit(event, "/api/admin/staff", { action: "payroll", ...payrollForm }, "Payroll payment recorded.")}><select required value={payrollForm.staffId} onChange={(event) => setPayrollForm({ ...payrollForm, staffId: event.target.value })}><option value="">Select staff member</option>{(data.staff as Row[] ?? []).map((person) => <option key={person.staffId} value={person.staffId}>{person.name} · {person.position}</option>)}</select><input type="month" required value={payrollForm.payPeriod} onChange={(event) => setPayrollForm({ ...payrollForm, payPeriod: event.target.value })} /><input type="number" min="0.01" step="0.01" placeholder="Amount paid" required value={payrollForm.amount} onChange={(event) => setPayrollForm({ ...payrollForm, amount: event.target.value })} /><select value={payrollForm.paymentMethod} onChange={(event) => setPayrollForm({ ...payrollForm, paymentMethod: event.target.value })}><option>Bank</option><option>Cash</option></select><input type="date" value={payrollForm.paidAt} onChange={(event) => setPayrollForm({ ...payrollForm, paidAt: event.target.value })} /><input placeholder="Transaction reference" value={payrollForm.reference} onChange={(event) => setPayrollForm({ ...payrollForm, reference: event.target.value })} /><button className="button button-dark" disabled={busy}>Record payment</button></form>{error && <p className="login-error">{error}</p>}{message && <p className="admin-success">{message}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Staff</th><th>Position</th><th>Monthly salary</th><th>Action</th></tr></thead><tbody>{(data.staff as Row[] ?? []).map((person) => <tr key={person.staffId}><td>{person.name}</td><td>{person.position}</td><td>₹{Number(person.salary).toLocaleString("en-IN")}</td><td><button type="button" onClick={() => { const salary = window.prompt("Monthly salary", person.salary); if (salary !== null) void patch("/api/admin/staff", { staffId: person.staffId, salary }, "Salary updated."); }}>Edit salary</button><button type="button" onClick={() => patch("/api/admin/staff", { staffId: person.staffId, action: "delete" }, "Staff member removed.")}>Delete</button></td></tr>)}{!data.staff?.length && <tr><td colSpan={4}>No staff records found.</td></tr>}</tbody></table></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Pay period</th><th>Staff ID</th><th>Paid date</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead><tbody>{(data.payroll as Row[] ?? []).map((entry) => <tr key={entry.payrollId}><td>{entry.payPeriod}</td><td>{entry.staffId}</td><td>{entry.paidAt}</td><td>₹{Number(entry.amount).toLocaleString("en-IN")}</td><td>{entry.paymentMethod}</td><td>{entry.reference}</td></tr>)}{!data.payroll?.length && <tr><td colSpan={6}>No payroll payments recorded.</td></tr>}</tbody></table></div></section></section>;

  if (section === "marks") {
    const selectedExam = (data.exams as Row[] ?? []).find((exam) => exam.examId === markForm.examId);
    const students = (data.students as Row[] ?? []).filter((student) => student.classOfAdmission === selectedExam?.className);
    const chosenStudent = students.find((student) => student.studentId === markForm.studentId);
    const subjects = (data.subjects as Row[] ?? []).filter((subject) => subject.className === chosenStudent?.classOfAdmission);
    return <section className="admin-content"><section className="admin-panel"><h2>Exams & <em>marksheets</em></h2>{scopePicker()}<form className="admin-form admin-form-wide" onSubmit={(event) => submit(event, "/api/admin/marks", { action: "exam", ...examForm }, "Exam created.")}><select value={examForm.className} onChange={(event) => setExamForm({ ...examForm, className: event.target.value })}>{admissionClasses.map((item) => <option key={item}>{item}</option>)}</select><input placeholder="Exam title" required value={examForm.title} onChange={(event) => setExamForm({ ...examForm, title: event.target.value })} /><input placeholder="Academic year" required value={examForm.academicYear} onChange={(event) => setExamForm({ ...examForm, academicYear: event.target.value })} /><input placeholder="Term (optional)" value={examForm.term} onChange={(event) => setExamForm({ ...examForm, term: event.target.value })} /><input type="date" value={examForm.examDate} onChange={(event) => setExamForm({ ...examForm, examDate: event.target.value })} /><button className="button button-dark" disabled={busy}>Create exam</button></form><h3>Enter or update marks</h3><form className="admin-form admin-form-wide" onSubmit={(event) => submit(event, "/api/admin/marks", { action: "mark", ...markForm }, "Marks saved.")}><select required value={markForm.examId} onChange={(event) => setMarkForm({ ...markForm, examId: event.target.value, studentId: "", subject: "" })}><option value="">Select exam</option>{(data.exams as Row[] ?? []).map((exam) => <option key={exam.examId} value={exam.examId}>{exam.title} · {exam.className}</option>)}</select><select required value={markForm.studentId} onChange={(event) => setMarkForm({ ...markForm, studentId: event.target.value, subject: "" })}><option value="">Select student</option>{students.map((student) => <option key={student.studentId} value={student.studentId}>{student.fullName} · {student.classOfAdmission}</option>)}</select><select required value={markForm.subject} onChange={(event) => setMarkForm({ ...markForm, subject: event.target.value })}><option value="">Select subject</option>{subjects.map((subject) => <option key={subject.subjectId}>{subject.subjectName}</option>)}</select><input type="number" min="0.01" step="0.01" placeholder="Maximum marks" required value={markForm.maxMarks} onChange={(event) => setMarkForm({ ...markForm, maxMarks: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Marks obtained" required value={markForm.marksObtained} onChange={(event) => setMarkForm({ ...markForm, marksObtained: event.target.value })} /><input placeholder="Remarks" value={markForm.remarks} onChange={(event) => setMarkForm({ ...markForm, remarks: event.target.value })} /><button className="button button-dark" disabled={busy}>Save marks</button></form>{error && <p className="login-error">{error}</p>}{message && <p className="admin-success">{message}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Exam</th><th>Class</th><th>Academic year</th><th>Date</th><th>Marks entered</th></tr></thead><tbody>{(data.exams as Row[] ?? []).map((exam) => <tr key={exam.examId}><td>{exam.title}</td><td>{exam.className}</td><td>{exam.academicYear}</td><td>{exam.examDate}</td><td>{(data.marks as Row[] ?? []).filter((mark) => mark.examId === exam.examId).length}</td></tr>)}{!data.exams?.length && <tr><td colSpan={5}>No exams created.</td></tr>}</tbody></table></div></section></section>;
  }

  return null;
}
