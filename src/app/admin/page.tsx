"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { admissionClasses, feeClassName, feeClassesForScope, feeStructureOrganizations, isSangeetScope, isSeniorClass, isStreamFeeClass, organizations, parseFeeClassName, sangeetInstruments, scopeMatches } from "@/lib/organization";
import SchoolManagement from "@/components/SchoolManagement";
import FinanceDashboard from "@/components/FinanceDashboard";
import PaymentReviewPanel from "@/components/PaymentReviewPanel";
import MarketplaceAnalytics from "@/components/MarketplaceAnalytics";

type SessionUser = { userId: string; name: string; emailOrPhone: string; role: "Superadmin" | "SchoolAdmin" | "InitiativeAdmin" | "Teacher"; scope: string };
type Row = Record<string, string>;
type Metrics = { summary: { applications: number; students: number; pending: number; collected: number }; applicationStatuses: Record<string, number>; paymentTypes: Record<string, number>; cashByAdmin: Record<string, number> };

const emptyMetrics: Metrics = { summary: { applications: 0, students: 0, pending: 0, collected: 0 }, applicationStatuses: {}, paymentTypes: {}, cashByAdmin: {} };
const tabs = ["overview", "applications", "students", "payments", "teachers", "academics", "timetable", "attendance", "leaves", "expenses", "notifications", "staff", "marks", "bank", "catalog", "orders", "fees", "news", "features", "users"];
const marketplaceScopes = ["prayas-publications", "prayas-book-rally", "amar-pathar"];
const superadminIcons: Record<string, string> = { overview: "⌂", applications: "▣", students: "♙", payments: "₹", teachers: "◇", academics: "✦", timetable: "▦", attendance: "✓", leaves: "◷", expenses: "−", notifications: "◉", staff: "♟", marks: "▤", bank: "▤", catalog: "▥", orders: "◇", fees: "₿", news: "✎", features: "◉", users: "♟" };

function money(value: unknown) { return `₹${(Number(value) || 0).toLocaleString("en-IN")}`; }
function organizationLabel(scope: string) { return organizations.find((item) => item.key === scope)?.name ?? scope; }
function TabButton({ tab, active, onClick }: { tab: string; active: boolean; onClick: () => void }) { return <button className={`admin-tab${active ? " active" : ""}`} type="button" onClick={onClick}>{tab.replace(/(^|[-_])\w/g, (value) => value.replace(/[-_]/, " ").toUpperCase())}</button>; }
function Metric({ label, value }: { label: string; value: string | number }) { return <article className="admin-metric"><small>{label}</small><strong>{value}</strong></article>; }

export default function AdminPage() {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [metrics, setMetrics] = useState<Metrics>(emptyMetrics);
  const [applications, setApplications] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [students, setStudents] = useState<Row[]>([]);
  const [users, setUsers] = useState<Row[]>([]);
  const [fees, setFees] = useState<Row[]>([]);
  const [news, setNews] = useState<Row[]>([]);
  const [features, setFeatures] = useState<Row[]>([]);
  const [subjects, setSubjects] = useState<Row[]>([]);
  const [timetable, setTimetable] = useState<Row[]>([]);
  const [leaves, setLeaves] = useState<Row[]>([]);
  const [catalog, setCatalog] = useState<Row[]>([]);
  const [marketplaceOrders, setMarketplaceOrders] = useState<Row[]>([]);
  const [printRequests, setPrintRequests] = useState<Row[]>([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [feeForm, setFeeForm] = useState({ feeId: "", scope: organizations[0].key, className: "Ankur", stream: "", instrument: "", admissionFee: "", monthlyFee: "", yearlyFee: "", installment1: "", installment2: "", installment3: "" });
  const [newsForm, setNewsForm] = useState({ newsId: "", title: "", description: "", content: "", date: new Date().toISOString().slice(0, 10), link: "", image: "", label: "News", category: "All" });
  const [userForm, setUserForm] = useState({ name: "", emailOrPhone: "", role: "Teacher", scope: organizations[0].key, password: "" });
  const [assignmentForm, setAssignmentForm] = useState<Record<string, { section: string; rollNumber: string }>>({});
  const [paymentForm, setPaymentForm] = useState<Record<string, { type: string; amount: string; method: string; utrReference: string }>>({});
  const [promotionForm, setPromotionForm] = useState<Record<string, string>>({});
  const [promotionAction, setPromotionAction] = useState<Record<string, string>>({});
  const [subjectForm, setSubjectForm] = useState({ scope: "", className: "V", subjectName: "" });
  const [timetableForm, setTimetableForm] = useState({ timetableId: "", scope: "", className: "V", section: "", day: "Monday", period: "1", subject: "", teacherId: "" });
  const [leaveForm, setLeaveForm] = useState({ fromDate: "", toDate: "", reason: "" });
  const [featureScope, setFeatureScope] = useState("All");
  const [catalogForm, setCatalogForm] = useState({ itemId: "", scope: marketplaceScopes[0], category: "Books", title: "", description: "", price: "", stock: "", image: "" });
  const [orderStatusForm, setOrderStatusForm] = useState<Record<string, string>>({});
  const [printStatusForm, setPrintStatusForm] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/auth/session").then(async (response) => {
      const data = await response.json();
      if (response.ok && ["Superadmin", "SchoolAdmin", "InitiativeAdmin", "Teacher"].includes(data.user?.role)) setSession(data.user);
      else setError("Admin access required.");
      setLoading(false);
    }).catch(() => { setError("Unable to load the session."); setLoading(false); });
  }, []);

  useEffect(() => {
    if (!session) return;
    const read = async (url: string): Promise<any> => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch(url);
          const text = await response.text();
          let data: Record<string, any> = {};
          let invalidJson = false;
          if (text.trim()) {
            try { data = JSON.parse(text) as Record<string, any>; } catch { invalidJson = true; }
          }
          if (response.ok && !invalidJson) return data;
          const message = invalidJson ? `Invalid response from ${url}.` : data.error ?? `Request failed (${response.status}) for ${url}.`;
          if (response.status < 500 || attempt === 2) throw new Error(message);
        } catch (reason) {
          if (attempt === 2) throw reason instanceof Error ? reason : new Error(`Request failed for ${url}.`);
        }
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
      throw new Error(`Request failed for ${url}.`);
    };
    setLoading(true);
    setError("");
    const teacher = session.role === "Teacher";
    const marketplaceAdmin = session.role === "Superadmin" || (session.role === "InitiativeAdmin" && marketplaceScopes.includes(session.scope));
    Promise.allSettled([
      teacher ? Promise.resolve(emptyMetrics) : read("/api/admin/dashboard"),
      teacher ? Promise.resolve({ applications: [], payments: [] }) : read("/api/admin/applications"),
      teacher ? Promise.resolve({ users: [] }) : read("/api/admin/users"),
      read(`/api/admin/operations?kind=${teacher ? "leaves" : "all"}`),
      teacher ? Promise.resolve({ feeStructures: [] }) : read(`/api/fee-structures${session.role === "Superadmin" ? "" : `?scope=${encodeURIComponent(session.scope)}`}`),
      teacher ? Promise.resolve({ news: [] }) : read("/api/news"),
      teacher ? Promise.resolve({ features: [] }) : read(`/api/features?scope=${encodeURIComponent(session.role === "Superadmin" ? "All" : session.scope)}`),
      marketplaceAdmin ? read(`/api/marketplace?scope=${encodeURIComponent(session.role === "Superadmin" ? "All" : session.scope)}`) : Promise.resolve({ items: [] }),
      marketplaceAdmin ? read(`/api/marketplace/orders?scope=${encodeURIComponent(session.role === "Superadmin" ? "All" : session.scope)}`) : Promise.resolve({ orders: [] }),
      marketplaceAdmin && (session.role === "Superadmin" || session.scope === "prayas-book-rally") ? read("/api/marketplace/print-requests?scope=prayas-book-rally") : Promise.resolve({ requests: [] }),
    ]).then((results) => {
      const valueAt = (index: number, fallback: Record<string, any>) => results[index].status === "fulfilled" ? results[index].value : fallback;
      if (results.some((result) => result.status === "rejected")) setError("Some admin data is temporarily unavailable. Refresh to retry.");
      const dashboard = valueAt(0, emptyMetrics);
      const applicationData = valueAt(1, { applications: [], payments: [] });
      const userData = valueAt(2, { users: [] });
      const operationData = valueAt(3, { students: [], subjects: [], timetable: [], leaves: [] });
      const feeData = valueAt(4, { feeStructures: [] });
      const newsData = valueAt(5, { news: [] });
      const featureData = valueAt(6, { features: [] });
      const catalogData = valueAt(7, { items: [] });
      const orderData = valueAt(8, { orders: [] });
      const printData = valueAt(9, { requests: [] });
      setMetrics(dashboard);
      setApplications(applicationData.applications ?? []);
      setPayments(applicationData.payments ?? []);
      setUsers(userData.users ?? []);
      setStudents(operationData.students ?? []);
      setSubjects(operationData.subjects ?? []);
      setTimetable(operationData.timetable ?? []);
      setLeaves(operationData.leaves ?? []);
      setFees((feeData.feeStructures ?? []).filter((fee: Row) => feeStructureOrganizations.some((organization) => organization.key === fee.scope)));
      setNews(newsData.news ?? []);
      setFeatures(featureData.features ?? []);
      setCatalog(catalogData.items ?? []);
      setMarketplaceOrders(orderData.orders ?? []);
      setPrintRequests(printData.requests ?? []);
      const defaultSchool = session.role === "Superadmin" ? organizations.find((organization) => organization.kind === "school")?.key ?? session.scope : session.scope;
      setSubjectForm((current) => ({ ...current, scope: current.scope && current.scope !== "All" ? current.scope : defaultSchool }));
      setTimetableForm((current) => ({ ...current, scope: current.scope && current.scope !== "All" ? current.scope : defaultSchool }));
      setCatalogForm((current) => ({ ...current, scope: session.role === "InitiativeAdmin" ? session.scope : current.scope }));
    }).catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false));
  }, [session, refreshKey]);

  async function mutate(url: string, options: RequestInit, message: string) {
    setWorking(true); setError(""); setSuccess("");
    try {
      const response = await fetch(url, options);
      const text = await response.text();
      let data: Record<string, any> = {};
      if (text.trim()) { try { data = JSON.parse(text) as Record<string, any>; } catch { throw new Error(`Invalid response from ${url}.`); } }
      if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}) for ${url}.`);
      setSuccess(message); setRefreshKey((value) => value + 1); return data;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Request failed."); return null; } finally { setWorking(false); }
  }

  async function submitFee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { feeId, className, stream, ...body } = feeForm;
    const bodyWithClass = { ...body, className: feeClassName(className, stream) };
    const data = await mutate("/api/fee-structures", { method: feeId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(feeId ? { feeId, ...bodyWithClass } : bodyWithClass) }, feeId ? "Fee structure updated." : "Fee structure added.");
    if (data) setFeeForm((current) => ({ ...current, feeId: "", instrument: "", admissionFee: "", monthlyFee: "", yearlyFee: "", installment1: "", installment2: "", installment3: "" }));
  }

  async function submitNews(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { newsId, ...body } = newsForm;
    await mutate("/api/news", { method: newsId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newsId ? { newsId, ...body } : body) }, newsId ? "News item updated." : "News item added.");
    setNewsForm({ newsId: "", title: "", description: "", content: "", date: new Date().toISOString().slice(0, 10), link: "", image: "", label: "News", category: "All" });
  }

  async function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = await mutate("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(userForm) }, "Account created.");
    if (data?.status) setSuccess(`Account created with ${data.status.toLowerCase()} status.`);
    setUserForm((current) => ({ ...current, name: "", emailOrPhone: "", password: "" }));
  }

  async function editUser(target: Row) {
    const name = window.prompt("Account name", target.name);
    if (name === null) return;
    const emailOrPhone = window.prompt("Email or phone", target.emailOrPhone);
    if (emailOrPhone === null) return;
    const changes: Record<string, string> = { userId: target.userId, action: "update", name, emailOrPhone };
    if (session?.role === "Superadmin") {
      const role = window.prompt("Role (Teacher, SchoolAdmin, InitiativeAdmin)", target.role);
      if (role === null) return;
      const scope = window.prompt("Organization key", target.scope);
      if (scope === null) return;
      changes.role = role;
      changes.scope = scope;
    }
    await mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes) }, "Account updated.");
  }

  async function approveApplication(applicationId: string, status: string) { await mutate("/api/admin/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, action: "status", status }) }, `Application ${status.toLowerCase()}.`); }
  async function assignStudent(applicationId: string) {
    const values = assignmentForm[applicationId] ?? { section: "", rollNumber: "" };
    const data = await mutate("/api/admin/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, action: "assign", ...values }) }, "Student account created.");
    if (data?.studentId) setSuccess(`Student enrolled. ID: ${data.studentId}. Initial password: student's date of birth.`);
  }
  async function approvePayment(applicationId: string) {
    const values = paymentForm[applicationId] ?? { type: "Admission", amount: "", method: "Cash", utrReference: "" };
    await mutate("/api/admin/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, action: "approve-payment", ...values }) }, "Payment approved.");
  }
  async function decideLeave(leaveId: string, status: string) { await mutate("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "leave-decision", leaveId, status }) }, `Leave ${status.toLowerCase()}.`); }
  async function promote(studentId: string) { const toClass = promotionForm[studentId]; if (!toClass) return setError("Choose a destination class first."); const action = promotionAction[studentId] ?? "Promote"; await mutate("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "promotion", studentId, toClass, action }) }, `Student ${action.toLowerCase()}d.`); }

  async function submitBankStatement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setWorking(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/admin/bank-statements", { method: "POST", body: new FormData(event.currentTarget) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Verification failed.");
      setSuccess(data.verified ? "Bank statement uploaded and payment auto-verified." : "Bank statement uploaded."); setRefreshKey((value) => value + 1); event.currentTarget.reset();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Verification failed."); } finally { setWorking(false); }
  }

  async function submitCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { itemId, ...body } = catalogForm;
    await mutate("/api/marketplace", { method: itemId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(itemId ? { itemId, ...body } : body) }, itemId ? "Catalog item updated." : "Catalog item added.");
    setCatalogForm((current) => ({ ...current, itemId: "", title: "", description: "", price: "", stock: "", image: "" }));
  }

  async function updateMarketplaceOrder(orderId: string) {
    const status = orderStatusForm[orderId];
    if (!status) return;
    await mutate("/api/marketplace/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, status }) }, "Order status updated.");
  }

  async function updatePrintRequest(requestId: string) {
    const status = printStatusForm[requestId];
    if (!status) return;
    await mutate("/api/marketplace/print-requests", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId, status }) }, "Print request status updated.");
  }

  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/login"; }
  function feeFor(application: Row, type: string) { const fee = fees.find((item) => scopeMatches(item.scope, application.school) && item.className === feeClassName(application.classOfAdmission, application.stream)); const key = type === "Admission" ? "admissionFee" : type === "Monthly" ? "monthlyFee" : type === "Yearly" ? "yearlyFee" : type === "Installment 1" ? "installment1" : type === "Installment 2" ? "installment2" : "installment3"; return fee?.[key] ?? ""; }
  function feePaymentTypes(application: Row) { return isStreamFeeClass(feeClassName(application.classOfAdmission, application.stream)) ? ["Admission", "Yearly", "Installment 1", "Installment 2", "Installment 3"] : ["Admission", "Monthly", "Yearly"]; }
  function feeLabel(className: string) { const parsed = parseFeeClassName(className); return parsed.stream ? `${parsed.className} · ${parsed.stream}` : className; }
  function enabled(featureKey: string) { return features.some((feature) => feature.featureKey === featureKey && feature.scope === featureScope && feature.enabled === "true"); }
  function canChangeTargetPassword(target: Row) { return session?.role === "Superadmin" || (session?.role === "SchoolAdmin" && target.role === "Teacher" && scopeMatches(session.scope, target.scope)); }
  function canSee(tab: string) {
    if (session?.role === "Superadmin") return true;
    if (session?.role === "SchoolAdmin") return !["catalog", "orders", "fees", "features"].includes(tab);
    if (session?.role === "InitiativeAdmin") return ["overview", "applications", "students", "payments", ...(marketplaceScopes.includes(session.scope) ? ["catalog", "orders"] : [])].includes(tab);
    return ["overview", "timetable", "attendance", "leaves"].includes(tab);
  }

  const visibleTabs = useMemo(() => tabs.filter(canSee), [session]);
  const feeClassOptions = feeClassesForScope(feeForm.scope);
  if (loading && !session) return <main className="admin-page"><section className="auth-card"><p>Loading secure dashboard…</p></section></main>;
  if (!session) return <main className="admin-page"><section className="auth-card"><p className="login-error">{error || "Admin access required."}</p><a className="button button-dark" href="/login">Go to sign in</a></section></main>;

  return <main className={`admin-page${session.role === "Superadmin" ? " superadmin-page" : ""}`} data-school-theme={session.role === "Superadmin" ? "pacb" : session.scope}>
    {session.role === "Superadmin" && <aside className="superadmin-sidebar"><div className="superadmin-brand"><span className="superadmin-brand-mark">P</span><span><strong>PACB</strong><small>Organization control</small></span></div><div className="superadmin-nav-label">Workspace</div><nav className="superadmin-nav" aria-label="Superadmin sections">{visibleTabs.map((tab) => <button className={`superadmin-nav-item${activeTab === tab ? " active" : ""}`} type="button" key={tab} onClick={() => setActiveTab(tab)}><span className="superadmin-nav-icon">{superadminIcons[tab] ?? "•"}</span><span>{tab.replace(/(^|[-_])\w/g, (value) => value.replace(/[-_]/, " ").toUpperCase())}</span></button>)}</nav><div className="superadmin-sidebar-footer"><span>Signed in as</span><strong>{session.name}</strong><small>{session.emailOrPhone}</small></div></aside>}
    <div className="admin-workspace">
    <header className="admin-header"><div><p className="eyebrow">PACB administration</p><h1>{session.role === "Superadmin" ? <>Organization <em>control room</em></> : <>{organizationLabel(session.scope)} <em>portal</em></>}</h1><p className="admin-scope">Signed in as {session.name} · {session.role}</p></div><button className="button button-light" type="button" onClick={logout}>Sign out</button></header>
    <nav className="admin-tabs" aria-label="Admin sections">{visibleTabs.map((tab) => <TabButton key={tab} tab={tab} active={activeTab === tab} onClick={() => setActiveTab(tab)} />)}</nav>
    {error && <p className="login-error admin-message">{error}</p>}{success && <p className="admin-success admin-message">{success}</p>}{working && <p className="admin-working">Saving…</p>}

    {activeTab === "overview" && <section className="admin-content"><section className="superadmin-welcome"><div><span className="superadmin-overline">Good to see you, {session.name}</span><h2>Keep PACB moving <em>forward.</em></h2><p>Monitor every school, initiative, payment and account from one organization-wide workspace.</p></div><div className="superadmin-quick-actions"><button type="button" onClick={() => setActiveTab("applications")}>Review applications <span>↗</span></button><button type="button" onClick={() => setActiveTab("users")}>Manage access <span>↗</span></button><button type="button" onClick={() => setActiveTab("fees")}>Update fees <span>↗</span></button></div></section><div className="admin-metrics"><Metric label="Applications" value={metrics.summary.applications} /><Metric label="Enrolled students" value={metrics.summary.students} /><Metric label="Pending review" value={metrics.summary.pending} /><Metric label="Approved fees" value={money(metrics.summary.collected)} /></div><div className="admin-chart-grid"><section className="admin-panel"><h2>Application <em>status</em></h2>{Object.entries(metrics.applicationStatuses).map(([label, value]) => <div className="chart-row" key={label}><span>{label}</span><div><i style={{ width: `${Math.min(100, value * 12)}%` }} /></div><b>{value}</b></div>)}{!Object.keys(metrics.applicationStatuses).length && <p className="muted">No applications yet.</p>}</section><section className="admin-panel"><h2>Cash collected <em>by admin</em></h2>{Object.entries(metrics.cashByAdmin).map(([label, value]) => <div className="chart-row" key={label}><span>{label}</span><div><i style={{ width: `${Math.min(100, (value / Math.max(metrics.summary.collected, 1)) * 100)}%` }} /></div><b>{money(value)}</b></div>)}{!Object.keys(metrics.cashByAdmin).length && <p className="muted">No approved cash payments yet.</p>}</section></div><section className="admin-panel"><h2>Payment <em>mix</em></h2><div className="mini-stat-grid">{Object.entries(metrics.paymentTypes).map(([label, value]) => <Metric key={label} label={label} value={value} />)}</div></section></section>}
    {activeTab === "overview" && ["Superadmin", "SchoolAdmin"].includes(session.role) && <FinanceDashboard session={session} />}

    {["timetable", "attendance", "expenses", "notifications", "staff", "marks"].includes(activeTab) && <SchoolManagement section={activeTab} session={session} />}
    {activeTab === "academics" && session.role === "Superadmin" && <section className="admin-content"><section className="admin-panel"><label className="field"><span>School for academic setup</span><select value={subjectForm.scope} onChange={(event) => { setSubjectForm((current) => ({ ...current, scope: event.target.value })); setTimetableForm((current) => ({ ...current, scope: event.target.value })); }}>{organizations.filter((organization) => organization.kind === "school").map((organization) => <option key={organization.key} value={organization.key}>{organization.name}</option>)}</select></label></section></section>}

    {activeTab === "applications" && <section className="admin-content"><section className="admin-panel"><h2>Admission <em>applications</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>School</th><th>Class</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead><tbody>{applications.map((application) => { const assignment = assignmentForm[application.applicationId] ?? { section: "", rollNumber: "" }; const payment = paymentForm[application.applicationId] ?? { type: "Admission", amount: feeFor(application, "Admission"), method: application.paymentMethod || "Cash", utrReference: application.utrReference || "" }; return <tr key={application.applicationId}><td><strong>{application.fullName}</strong><small>{application.applicationId?.slice(0, 8)}</small></td><td>{organizationLabel(application.school)}</td><td>{application.classOfAdmission}{application.stream && ` · ${application.stream}`}</td><td><select value={payment.type} onChange={(event) => setPaymentForm((current) => ({ ...current, [application.applicationId]: { ...payment, type: event.target.value, amount: feeFor(application, event.target.value) } }))}>{feePaymentTypes(application).map((type) => <option key={type}>{type}</option>)}</select><input className="small-input" value={payment.amount} placeholder="Amount" onChange={(event) => setPaymentForm((current) => ({ ...current, [application.applicationId]: { ...payment, amount: event.target.value } }))} /><select value={payment.method} onChange={(event) => setPaymentForm((current) => ({ ...current, [application.applicationId]: { ...payment, method: event.target.value } }))}><option>Cash</option><option>GPay</option><option>Paytm</option><option>PhonePe</option></select><input className="small-input" value={payment.utrReference} placeholder="UTR" onChange={(event) => setPaymentForm((current) => ({ ...current, [application.applicationId]: { ...payment, utrReference: event.target.value } }))} /></td><td>{application.status}</td><td className="action-stack"><button onClick={() => approveApplication(application.applicationId, "Approved")}>Approve</button><button onClick={() => approveApplication(application.applicationId, "Rejected")}>Reject</button><button onClick={() => approvePayment(application.applicationId)}>Approve fee</button><input className="small-input" value={assignment.section} placeholder="Section" onChange={(event) => setAssignmentForm((current) => ({ ...current, [application.applicationId]: { ...assignment, section: event.target.value } }))} /><input className="small-input" value={assignment.rollNumber} placeholder="Roll no." onChange={(event) => setAssignmentForm((current) => ({ ...current, [application.applicationId]: { ...assignment, rollNumber: event.target.value } }))} /><button onClick={() => assignStudent(application.applicationId)}>Enroll + create login</button><a className="admin-link" href={`/api/admin/applications?download=${encodeURIComponent(application.applicationId)}`}>Download form</a></td></tr>; })}{!applications.length && <tr><td colSpan={6}>No applications found.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "students" && <section className="admin-content"><section className="admin-panel"><h2>Enrolled <em>students</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student ID</th><th>Name</th><th>Class</th><th>Section</th><th>Roll</th><th>Promote / demote</th></tr></thead><tbody>{students.map((student) => <tr key={student.studentId}><td>{student.studentId}</td><td>{student.fullName}</td><td>{student.classOfAdmission}</td><td>{student.section}</td><td>{student.rollNumber}</td><td><select value={promotionAction[student.studentId] ?? "Promote"} onChange={(event) => setPromotionAction((current) => ({ ...current, [student.studentId]: event.target.value }))}><option>Promote</option><option>Demote</option></select><select value={promotionForm[student.studentId] ?? ""} onChange={(event) => setPromotionForm((current) => ({ ...current, [student.studentId]: event.target.value }))}><option value="">Choose class</option>{admissionClasses.map((item) => <option key={item}>{item}</option>)}</select><button onClick={() => promote(student.studentId)}>Save class</button></td></tr>)}{!students.length && <tr><td colSpan={6}>No enrolled students found.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "payments" && <section className="admin-content"><section className="admin-panel"><h2>Fee <em>payments</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Payment</th><th>Application</th><th>Type</th><th>Amount</th><th>Method</th><th>Status</th><th>Approved by</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.paymentId}><td>{payment.paymentId?.slice(0, 8)}</td><td>{payment.applicationId?.slice(0, 8)}</td><td>{payment.type}</td><td>{money(payment.amount)}</td><td>{payment.method}</td><td>{payment.status}</td><td>{payment.approvedBy}</td></tr>)}{!payments.length && <tr><td colSpan={7}>No payments recorded yet.</td></tr>}</tbody></table></div></section></section>}
    {activeTab === "payments" && <PaymentReviewPanel />}
    {activeTab === "orders" && <MarketplaceAnalytics session={session} />}

    {activeTab === "teachers" && <section className="admin-content"><section className="admin-panel"><h2>Create <em>teacher account</em></h2><p className="muted">Set a password with at least 12 characters. New school-admin-created teachers remain pending until superadmin approval.</p><form className="admin-form" onSubmit={submitUser}><input placeholder="Teacher name" required value={userForm.name} onChange={(event) => setUserForm({ ...userForm, name: event.target.value, role: "Teacher" })} /><input placeholder="Phone number or email" required value={userForm.emailOrPhone} onChange={(event) => setUserForm({ ...userForm, emailOrPhone: event.target.value, role: "Teacher" })} /><input type="password" placeholder="Set password (min 12 chars)" minLength={12} required value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value, role: "Teacher" })} /><button className="button button-dark">Create teacher</button></form></section><section className="admin-panel"><h2>Teacher <em>accounts</em></h2><UserTable users={users.filter((candidate) => candidate.role === "Teacher")} canChangeTarget={canChangeTargetPassword} onPassword={(userId) => mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, action: "change-password", password: window.prompt("New password (minimum 12 characters)") ?? "" }) }, "Password changed.")} isSuperadmin={session.role === "Superadmin"} onStatus={(userId, status) => mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, action: "status", status }) }, `Teacher ${status.toLowerCase()}.`)} onEdit={(target) => { const name = window.prompt("Teacher name", target.name); if (name === null) return; const emailOrPhone = window.prompt("Phone or email", target.emailOrPhone); if (emailOrPhone !== null) void mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: target.userId, action: "update", name, emailOrPhone }) }, "Teacher details updated."); }} /></section></section>}

    {activeTab === "academics" && <section className="admin-content admin-two-column">
      <section className="admin-panel"><h2>Create <em>subject</em></h2><form className="admin-form" onSubmit={async (event) => { event.preventDefault(); await mutate("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "subject", ...subjectForm }) }, "Subject created."); setSubjectForm({ ...subjectForm, subjectName: "" }); }}><select value={subjectForm.className} onChange={(event) => setSubjectForm({ ...subjectForm, className: event.target.value })}>{admissionClasses.map((item) => <option key={item}>{item}</option>)}</select><input placeholder="Subject name" required value={subjectForm.subjectName} onChange={(event) => setSubjectForm({ ...subjectForm, subjectName: event.target.value })} /><button className="button button-dark">Add subject</button></form><div className="compact-list">{subjects.filter((subject) => subject.scope === subjectForm.scope).map((subject) => <span key={subject.subjectId}>{subject.className}: {subject.subjectName}<button type="button" onClick={() => mutate(`/api/admin/operations?kind=subject&id=${encodeURIComponent(subject.subjectId)}&scope=${encodeURIComponent(subject.scope)}`, { method: "DELETE" }, "Subject deleted.")}>Delete</button></span>)}</div></section>
      <section className="admin-panel"><h2>Set <em>weekly timetable</em></h2><form className="admin-form" onSubmit={async (event) => { event.preventDefault(); const { timetableId, ...body } = timetableForm; const result = await mutate("/api/admin/operations", { method: timetableId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(timetableId ? { kind: "timetable", id: timetableId, ...body } : { kind: "timetable", ...body }) }, timetableId ? "Timetable entry updated." : "Timetable entry created."); if (result) setTimetableForm({ ...timetableForm, timetableId: "", subject: "", teacherId: "" }); }}><select value={timetableForm.className} onChange={(event) => setTimetableForm({ ...timetableForm, className: event.target.value, subject: "" })}>{admissionClasses.map((item) => <option key={item}>{item}</option>)}</select><input placeholder="Section" value={timetableForm.section} onChange={(event) => setTimetableForm({ ...timetableForm, section: event.target.value })} /><select value={timetableForm.day} onChange={(event) => setTimetableForm({ ...timetableForm, day: event.target.value })}>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((item) => <option key={item}>{item}</option>)}</select><input type="number" min="1" max="10" placeholder="Period" required value={timetableForm.period} onChange={(event) => setTimetableForm({ ...timetableForm, period: event.target.value })} /><select required value={timetableForm.subject} onChange={(event) => setTimetableForm({ ...timetableForm, subject: event.target.value })}><option value="">Select subject</option>{subjects.filter((item) => item.scope === timetableForm.scope && item.className === timetableForm.className).map((item) => <option key={item.subjectId}>{item.subjectName}</option>)}</select><select value={timetableForm.teacherId} onChange={(event) => setTimetableForm({ ...timetableForm, teacherId: event.target.value })}><option value="">Unassigned</option>{users.filter((candidate) => candidate.role === "Teacher" && ["Approved", "Active"].includes(candidate.status) && scopeMatches(candidate.scope, timetableForm.scope)).map((teacher) => <option key={teacher.userId} value={teacher.userId}>{teacher.name} · {teacher.emailOrPhone}</option>)}</select><button className="button button-dark">{timetableForm.timetableId ? "Update timetable" : "Add timetable entry"}</button>{timetableForm.timetableId && <button type="button" onClick={() => setTimetableForm({ ...timetableForm, timetableId: "", subject: "", teacherId: "" })}>Cancel edit</button>}</form><div className="compact-list">{timetable.filter((entry) => entry.scope === timetableForm.scope).map((entry) => <span key={entry.timetableId}>{entry.day} · {entry.period} · {entry.className} {entry.section} · {entry.subject} · {users.find((teacher) => teacher.userId === entry.teacherId)?.name ?? "Unassigned"}<button type="button" onClick={() => setTimetableForm({ timetableId: entry.timetableId, scope: entry.scope, className: entry.className, section: entry.section, day: entry.day, period: entry.period, subject: entry.subject, teacherId: entry.teacherId })}>Edit</button><button type="button" onClick={() => mutate(`/api/admin/operations?kind=timetable&id=${encodeURIComponent(entry.timetableId)}&scope=${encodeURIComponent(entry.scope)}`, { method: "DELETE" }, "Timetable entry deleted.")}>Delete</button></span>)}</div></section>
    </section>}

    {activeTab === "leaves" && <section className="admin-content"><section className="admin-panel"><h2>Teacher <em>leave applications</em></h2>{session.role === "Teacher" && <form className="admin-form" onSubmit={async (event) => { event.preventDefault(); await mutate("/api/admin/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "leave", ...leaveForm }) }, "Leave application submitted."); setLeaveForm({ fromDate: "", toDate: "", reason: "" }); }}><input type="date" required value={leaveForm.fromDate} onChange={(event) => setLeaveForm({ ...leaveForm, fromDate: event.target.value })} /><input type="date" required value={leaveForm.toDate} onChange={(event) => setLeaveForm({ ...leaveForm, toDate: event.target.value })} /><input placeholder="Reason" required value={leaveForm.reason} onChange={(event) => setLeaveForm({ ...leaveForm, reason: event.target.value })} /><button className="button button-dark">Submit leave</button></form>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Teacher</th><th>Dates</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>{leaves.map((leave) => <tr key={leave.leaveId}><td>{leave.teacherId}</td><td>{leave.fromDate} – {leave.toDate}</td><td>{leave.reason}</td><td>{leave.status}</td><td>{session.role !== "Teacher" && leave.status === "Pending" && <><button onClick={() => decideLeave(leave.leaveId, "Approved")}>Approve</button><button onClick={() => decideLeave(leave.leaveId, "Rejected")}>Reject</button></>}</td></tr>)}{!leaves.length && <tr><td colSpan={5}>No leave applications found.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "bank" && <section className="admin-content"><section className="admin-panel"><h2>Upload bank statement & <em>verify fee</em></h2><p className="muted">The UTR and amount are matched against the application and configured fee before approval.</p><form className="admin-form" onSubmit={submitBankStatement}><input name="applicationId" placeholder="Application ID" required /><select name="type"><option>Admission</option><option>Monthly</option><option>Yearly</option><option>Installment 1</option><option>Installment 2</option><option>Installment 3</option></select><input name="amount" type="number" min="0" step="0.01" placeholder="Amount" required /><input name="utrReference" placeholder="UTR reference" required /><input name="file" type="file" accept=".pdf,.csv,image/jpeg,image/png" required /><button className="button button-dark">Upload and verify</button></form></section></section>}

    {activeTab === "catalog" && <section className="admin-content admin-two-column"><section className="admin-panel"><h2>Manage <em>catalog</em></h2><p className="muted">Add books or items for the initiative selected below. Deleted entries stay in Sheets for order history.</p><form className="admin-form" onSubmit={submitCatalog}>{session.role === "Superadmin" ? <select value={catalogForm.scope} onChange={(event) => setCatalogForm({ ...catalogForm, scope: event.target.value })}>{marketplaceScopes.map((scope) => <option key={scope} value={scope}>{organizationLabel(scope)}</option>)}</select> : <input value={organizationLabel(session.scope)} disabled />}{<input placeholder="Category" required value={catalogForm.category} onChange={(event) => setCatalogForm({ ...catalogForm, category: event.target.value })} />}<input placeholder="Title or item name" required value={catalogForm.title} onChange={(event) => setCatalogForm({ ...catalogForm, title: event.target.value })} /><textarea className="catalog-description" placeholder="Description" value={catalogForm.description} onChange={(event) => setCatalogForm({ ...catalogForm, description: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Price" required value={catalogForm.price} onChange={(event) => setCatalogForm({ ...catalogForm, price: event.target.value })} /><input type="number" min="0" step="1" placeholder="Stock" required value={catalogForm.stock} onChange={(event) => setCatalogForm({ ...catalogForm, stock: event.target.value })} /><input placeholder="Image path or URL (optional)" value={catalogForm.image} onChange={(event) => setCatalogForm({ ...catalogForm, image: event.target.value })} /><button className="button button-dark">{catalogForm.itemId ? "Update item" : "Add item"}</button></form></section><section className="admin-panel"><h2>Inventory <em>items</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Category</th><th>Item</th><th>Price</th><th>Stock</th><th>Status</th><th>Action</th></tr></thead><tbody>{catalog.map((item) => <tr key={item.itemId}><td>{item.category}</td><td><strong>{item.title}</strong><small>{item.itemId?.slice(0, 8)}</small></td><td>{money(item.price)}</td><td>{item.stock}</td><td>{item.status}</td><td><button onClick={() => setCatalogForm({ itemId: item.itemId, scope: item.scope, category: item.category, title: item.title, description: item.description, price: item.price, stock: item.stock, image: item.image })}>Edit</button><button onClick={() => mutate(`/api/marketplace?itemId=${encodeURIComponent(item.itemId)}`, { method: "DELETE" }, "Catalog item deleted.")}>Delete</button></td></tr>)}{!catalog.length && <tr><td colSpan={6}>No catalog items configured.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "orders" && <section className="admin-content"><section className="admin-panel"><h2>Marketplace <em>orders</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Item</th><th>Customer</th><th>Quantity</th><th>Total</th><th>Status</th><th>Action</th></tr></thead><tbody>{marketplaceOrders.map((order) => <tr key={order.orderId}><td>{order.orderId?.slice(0, 8)}<small>{organizationLabel(order.scope)}</small></td><td>{order.itemTitle}</td><td><strong>{order.customerName}</strong><small>{order.phone}{order.email && ` · ${order.email}`}</small><small>{order.address}</small></td><td>{order.quantity}</td><td>{money(order.totalAmount)}</td><td><select value={orderStatusForm[order.orderId] ?? order.status} onChange={(event) => setOrderStatusForm((current) => ({ ...current, [order.orderId]: event.target.value }))}>{["Pending", "Confirmed", "Packed", "Shipped", "Completed", "Cancelled"].map((status) => <option key={status}>{status}</option>)}</select></td><td><button onClick={() => updateMarketplaceOrder(order.orderId)}>Save</button></td></tr>)}{!marketplaceOrders.length && <tr><td colSpan={7}>No marketplace orders found.</td></tr>}</tbody></table></div></section>{(session.role === "Superadmin" || session.scope === "prayas-book-rally") && <section className="admin-panel"><h2>Book printing <em>requests</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Request</th><th>Book</th><th>Contact</th><th>Copies</th><th>File</th><th>Status</th><th>Action</th></tr></thead><tbody>{printRequests.map((item) => <tr key={item.requestId}><td>{item.requestId?.slice(0, 8)}</td><td><strong>{item.bookTitle}</strong><small>by {item.author}</small><small>{item.description}</small></td><td><strong>{item.contactName}</strong><small>{item.phone}{item.email && ` · ${item.email}`}</small><small>{item.address}</small></td><td>{item.quantity}</td><td>{item.fileLink ? <a className="admin-link" href={item.fileLink.split("\n")[0]} target="_blank" rel="noreferrer">Open file ↗</a> : "—"}</td><td><select value={printStatusForm[item.requestId] ?? item.status} onChange={(event) => setPrintStatusForm((current) => ({ ...current, [item.requestId]: event.target.value }))}>{["Pending", "Reviewing", "Accepted", "Rejected", "Completed"].map((status) => <option key={status}>{status}</option>)}</select></td><td><button onClick={() => updatePrintRequest(item.requestId)}>Save</button></td></tr>)}{!printRequests.length && <tr><td colSpan={7}>No book printing requests found.</td></tr>}</tbody></table></div></section>}</section>}

    {activeTab === "fees" && <section className="admin-content"><section className="admin-panel"><h2>Manage <em>fee structures</em></h2><form className="admin-form admin-form-wide" onSubmit={submitFee}><select value={feeForm.scope} onChange={(event) => { const scope = event.target.value; setFeeForm({ ...feeForm, scope, className: feeClassesForScope(scope)[0], stream: "", instrument: "" }); }}>{feeStructureOrganizations.map((organization) => <option key={organization.key} value={organization.key}>{organization.name}</option>)}</select><select value={feeForm.className} onChange={(event) => setFeeForm({ ...feeForm, className: event.target.value, stream: "", instrument: "" })}>{feeClassOptions.map((item) => <option key={item}>{item}</option>)}</select>{isSangeetScope(feeForm.scope) && <select required value={feeForm.instrument} onChange={(event) => setFeeForm({ ...feeForm, instrument: event.target.value })}><option value="">Select instrument</option>{sangeetInstruments.map((instrument) => <option key={instrument}>{instrument}</option>)}</select>}{isSeniorClass(feeForm.className) && <select required value={feeForm.stream} onChange={(event) => setFeeForm({ ...feeForm, stream: event.target.value })}><option value="">Select stream</option><option>Science</option><option>Arts</option><option>Commerce</option></select>}<input type="number" min="0" step="0.01" placeholder="Admission fee" required value={feeForm.admissionFee} onChange={(event) => setFeeForm({ ...feeForm, admissionFee: event.target.value })} />{isSangeetScope(feeForm.scope) ? <input type="number" min="0" step="0.01" placeholder="Monthly fee" required value={feeForm.monthlyFee} onChange={(event) => setFeeForm({ ...feeForm, monthlyFee: event.target.value })} /> : (!isSeniorClass(feeForm.className) || feeForm.stream) ? isSeniorClass(feeForm.className) ? <><input type="number" min="0" step="0.01" placeholder="Yearly fee" required value={feeForm.yearlyFee} onChange={(event) => setFeeForm({ ...feeForm, yearlyFee: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Installment 1" required value={feeForm.installment1} onChange={(event) => setFeeForm({ ...feeForm, installment1: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Installment 2" required value={feeForm.installment2} onChange={(event) => setFeeForm({ ...feeForm, installment2: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Installment 3" required value={feeForm.installment3} onChange={(event) => setFeeForm({ ...feeForm, installment3: event.target.value })} /></> : <><input type="number" min="0" step="0.01" placeholder="Monthly fee" required value={feeForm.monthlyFee} onChange={(event) => setFeeForm({ ...feeForm, monthlyFee: event.target.value })} /><input type="number" min="0" step="0.01" placeholder="Yearly fee" required value={feeForm.yearlyFee} onChange={(event) => setFeeForm({ ...feeForm, yearlyFee: event.target.value })} /></> : <p className="muted">Choose Science, Arts or Commerce to configure yearly fee and the three installments.</p>}<button className="button button-dark">{feeForm.feeId ? "Update fee" : "Add fee"}</button></form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Organization</th><th>Class</th><th>Instrument</th><th>Admission</th><th>Monthly</th><th>Yearly</th><th>Installment 1</th><th>Installment 2</th><th>Installment 3</th><th>Action</th></tr></thead><tbody>{fees.map((fee) => { const streamFee = isStreamFeeClass(fee.className); const parsed = parseFeeClassName(fee.className); const sangeetFee = isSangeetScope(fee.scope); return <tr key={fee.feeId}><td>{organizationLabel(fee.scope)}</td><td>{streamFee ? `${parsed.className} · ${parsed.stream}` : fee.className}</td><td>{fee.instrument || "—"}</td><td>{money(fee.admissionFee)}</td><td>{sangeetFee || !streamFee ? money(fee.monthlyFee) : "—"}</td><td>{fee.yearlyFee ? money(fee.yearlyFee) : "—"}</td><td>{streamFee ? money(fee.installment1) : "—"}</td><td>{streamFee ? money(fee.installment2) : "—"}</td><td>{streamFee ? money(fee.installment3) : "—"}</td><td><button onClick={() => setFeeForm({ feeId: fee.feeId, scope: fee.scope, className: parsed.className, stream: parsed.stream, instrument: fee.instrument ?? "", admissionFee: fee.admissionFee, monthlyFee: fee.monthlyFee, yearlyFee: fee.yearlyFee, installment1: fee.installment1 ?? "", installment2: fee.installment2 ?? "", installment3: fee.installment3 ?? "" })}>Edit</button><button onClick={() => mutate(`/api/fee-structures?feeId=${encodeURIComponent(fee.feeId)}`, { method: "DELETE" }, "Fee deleted.")}>Delete</button></td></tr>; })}{!fees.length && <tr><td colSpan={10}>No fee structures configured.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "news" && <section className="admin-content"><section className="admin-panel"><h2>Manage <em>news feed</em></h2><form className="admin-form admin-form-wide" onSubmit={submitNews}>
      <input placeholder="Title" required value={newsForm.title} onChange={(event) => setNewsForm({ ...newsForm, title: event.target.value })} />
      <input placeholder="Short description" required value={newsForm.description} onChange={(event) => setNewsForm({ ...newsForm, description: event.target.value })} />
      <textarea className="catalog-description" placeholder="Full story (optional)" value={newsForm.content} onChange={(event) => setNewsForm({ ...newsForm, content: event.target.value })} />
      <input type="date" value={newsForm.date} onChange={(event) => setNewsForm({ ...newsForm, date: event.target.value })} />
      <input placeholder="Video or article link" value={newsForm.link} onChange={(event) => setNewsForm({ ...newsForm, link: event.target.value })} />
      <input placeholder="Image path or URL" value={newsForm.image} onChange={(event) => setNewsForm({ ...newsForm, image: event.target.value })} />
      <input placeholder="Label (News, Video, School)" value={newsForm.label} onChange={(event) => setNewsForm({ ...newsForm, label: event.target.value })} />
      <select aria-label="News category" value={newsForm.category} onChange={(event) => setNewsForm({ ...newsForm, category: event.target.value })}>{["All", "Politics", "Sports", "Assam", "National", "International", "Entertainment", "Technology", "Business", "Health", "Science", "Environment", "Government", "Employment"].map((category) => <option key={category}>{category}</option>)}</select>
      <button className="button button-dark">{newsForm.newsId ? "Update news" : "Add news"}</button>
    </form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Title</th><th>Description</th><th>Status</th><th>Action</th></tr></thead><tbody>{news.map((item) => <tr key={item.newsId}><td>{item.date}</td><td>{item.title}</td><td>{item.description}</td><td>{item.status}</td><td><button onClick={() => setNewsForm({ newsId: item.newsId, title: item.title, description: item.description, content: item.content ?? "", date: item.date, link: item.link, image: item.image, label: item.label, category: item.category })}>Edit</button><button onClick={() => mutate(`/api/news?newsId=${encodeURIComponent(item.newsId)}`, { method: "DELETE" }, "News deleted.")}>Delete</button></td></tr>)}{!news.length && <tr><td colSpan={5}>No news items found.</td></tr>}</tbody></table></div></section></section>}

    {activeTab === "features" && <section className="admin-content"><section className="admin-panel"><h2>Student document <em>visibility</em></h2><label className="field"><span>Organization scope</span><select value={featureScope} onChange={(event) => setFeatureScope(event.target.value)}><option value="All">All organizations</option>{organizations.map((organization) => <option key={organization.key} value={organization.key}>{organization.name}</option>)}</select></label><div className="feature-toggle"><label><input type="checkbox" checked={enabled("marksheet")} onChange={(event) => mutate("/api/features", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ featureKey: "marksheet", scope: featureScope, enabled: event.target.checked }) }, "Marksheet visibility updated.")} /> Enable marksheet</label><label><input type="checkbox" checked={enabled("admitCard")} onChange={(event) => mutate("/api/features", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ featureKey: "admitCard", scope: featureScope, enabled: event.target.checked }) }, "Admit card visibility updated.")} /> Enable admit card</label></div></section></section>}

    {activeTab === "users" && <section className="admin-content"><section className="admin-panel"><h2>Create <em>admin or teacher</em></h2><form className="admin-form admin-form-wide" onSubmit={submitUser}><input placeholder="Name" required value={userForm.name} onChange={(event) => setUserForm({ ...userForm, name: event.target.value })} /><input placeholder="Email or phone" required value={userForm.emailOrPhone} onChange={(event) => setUserForm({ ...userForm, emailOrPhone: event.target.value })} />{session.role === "Superadmin" ? <select value={userForm.role} onChange={(event) => setUserForm({ ...userForm, role: event.target.value })}><option>Teacher</option><option>SchoolAdmin</option><option>InitiativeAdmin</option></select> : <input value="Teacher" readOnly aria-label="Account role" />}<select value={userForm.scope} onChange={(event) => setUserForm({ ...userForm, scope: event.target.value })}>{organizations.map((organization) => <option key={organization.key} value={organization.key}>{organization.name}</option>)}</select><input type="password" placeholder="Password (min 12 chars)" required minLength={12} value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} /><button className="button button-dark">Create account</button></form><UserTable users={users} canChangeTarget={canChangeTargetPassword} onPassword={(userId) => mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, action: "change-password", password: window.prompt("New password (minimum 12 characters)") ?? "" }) }, "Password changed.")} isSuperadmin={session.role === "Superadmin"} onStatus={(userId, status) => mutate("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, action: "status", status }) }, `Account ${status.toLowerCase()}.`)} onEdit={editUser} /></section></section>}
    </div>
  </main>;
}

function UserTable({ users, canChangeTarget, onPassword, isSuperadmin = false, onStatus, onEdit }: { users: Row[]; canChangeTarget: (user: Row) => boolean; onPassword: (userId: string) => void; isSuperadmin?: boolean; onStatus?: (userId: string, status: string) => void; onEdit?: (user: Row) => void }) {
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Identifier</th><th>Role</th><th>Scope</th><th>Status</th><th>Action</th></tr></thead><tbody>{users.map((user) => <tr key={user.userId}><td>{user.name}</td><td>{user.emailOrPhone}</td><td>{user.role}</td><td>{organizationLabel(user.scope)}</td><td>{user.status}</td><td>{canChangeTarget(user) && <button onClick={() => onPassword(user.userId)}>Change password</button>}{isSuperadmin && user.role === "Teacher" && user.status === "Pending" && onStatus && <><button onClick={() => onStatus(user.userId, "Approved")}>Approve</button><button onClick={() => onStatus(user.userId, "Rejected")}>Decline</button></>}{onStatus && user.status !== "Deleted" && (isSuperadmin || (user.role === "Teacher" && canChangeTarget(user))) && <button onClick={() => onStatus(user.userId, "Deleted")}>Delete</button>}{onEdit && user.status !== "Deleted" && (isSuperadmin || (user.role === "Teacher" && canChangeTarget(user))) && <button onClick={() => onEdit(user)}>Edit</button>}</td></tr>)}{!users.length && <tr><td colSpan={6}>No accounts found.</td></tr>}</tbody></table></div>;
}
