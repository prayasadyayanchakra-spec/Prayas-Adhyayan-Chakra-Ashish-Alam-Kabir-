"use client";

import { useEffect, useState } from "react";

type Summary = { collected: number; cashCollected: number; bankCollected: number; pendingFees: number; pendingPayments: number; expenses: number; netCash: number; netBank: number };
type School = { scope: string; name: string; students: number; pending: number; collected: number; cash: number; bank: number; expenses: number; netCash: number; netBank: number };
type OrganizationStats = { scope: string; name: string; kind: string; students: number; feeStructures: number };
type Report = { summary: Summary; classPendingFees: Record<string, number>; classCollection: Record<string, number>; classCash: Record<string, number>; classBank: Record<string, number>; classExpenses: Record<string, number>; schoolFinance: School[]; organizationAnalytics: OrganizationStats[] };
type Session = { role: string };

const ranges = [{ value: "today", label: "Today" }, { value: "week", label: "This week" }, { value: "month", label: "This month" }, { value: "year", label: "This year" }, { value: "all", label: "All time" }];

function money(value: number) {
  return `₹${(Number(value) || 0).toLocaleString("en-IN")}`;
}

export default function FinanceDashboard({ session }: { session: Session }) {
  const [range, setRange] = useState("year");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/dashboard?range=${range}`).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to load financial dashboard.");
      if (active) setReport(data);
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load financial dashboard.");
    });
    return () => { active = false; };
  }, [range]);

  if (error) return <section className="admin-content"><p className="login-error">{error}</p></section>;
  if (!report) return <section className="admin-content"><p className="muted">Loading financial dashboard…</p></section>;
  const { summary } = report;
  return <section className="admin-content finance-dashboard">
    <section className="admin-panel"><div className="finance-heading"><div><h2>Financial <em>overview</em></h2><p className="muted">Collections, expenses, and balances for the selected period. Outstanding fees are calculated as of today.</p></div><label className="field"><span>Period</span><select value={range} onChange={(event) => setRange(event.target.value)}>{ranges.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label></div>
      <div className="admin-metrics finance-metrics"><article className="admin-metric"><small>Cash collected</small><strong>{money(summary.cashCollected)}</strong></article><article className="admin-metric"><small>Bank collected</small><strong>{money(summary.bankCollected)}</strong></article><article className="admin-metric"><small>Scheduled fees pending</small><strong>{money(summary.pendingFees)}</strong></article><article className="admin-metric"><small>Payments awaiting approval</small><strong>{summary.pendingPayments}</strong></article><article className="admin-metric"><small>Total expenses + payroll</small><strong>{money(summary.expenses)}</strong></article><article className="admin-metric"><small>Net cash</small><strong>{money(summary.netCash)}</strong></article><article className="admin-metric"><small>Net bank</small><strong>{money(summary.netBank)}</strong></article></div>
    </section>
    {session.role === "Superadmin" && <section className="admin-panel"><h2>School-wise <em>analytics</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>School</th><th>Students</th><th>Pending fees</th><th>Collection</th><th>Cash</th><th>Bank</th><th>Expenses + payroll</th><th>Net cash</th><th>Net bank</th></tr></thead><tbody>{report.schoolFinance.map((school) => <tr key={school.scope}><td>{school.name}</td><td>{school.students}</td><td>{money(school.pending)}</td><td>{money(school.collected)}</td><td>{money(school.cash)}</td><td>{money(school.bank)}</td><td>{money(school.expenses)}</td><td>{money(school.netCash)}</td><td>{money(school.netBank)}</td></tr>)}</tbody></table></div></section>}
    {session.role === "Superadmin" && <section className="admin-panel"><h2>Schools & wings <em>overview</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Organization</th><th>Type</th><th>Students</th><th>Fee structures</th></tr></thead><tbody>{report.organizationAnalytics.map((organization) => <tr key={organization.scope}><td>{organization.name}</td><td>{organization.kind}</td><td>{organization.students}</td><td>{organization.feeStructures}</td></tr>)}</tbody></table></div></section>}
    <section className="admin-panel"><h2>Class-wise <em>finance</em></h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Class</th><th>Cash collection</th><th>Bank collection</th><th>Expenses in period</th><th>Outstanding fees</th></tr></thead><tbody>{Array.from(new Set([...Object.keys(report.classCollection), ...Object.keys(report.classExpenses), ...Object.keys(report.classPendingFees)])).map((className) => <tr key={className}><td>{className}</td><td>{money(report.classCash[className] ?? 0)}</td><td>{money(report.classBank[className] ?? 0)}</td><td>{money(report.classExpenses[className] ?? 0)}</td><td>{money(report.classPendingFees[className] ?? 0)}</td></tr>)}{!Object.keys(report.classPendingFees).length && !Object.keys(report.classCollection).length && !Object.keys(report.classExpenses).length && <tr><td colSpan={5}>No class-wise finance records found.</td></tr>}</tbody></table></div></section>
  </section>;
}
