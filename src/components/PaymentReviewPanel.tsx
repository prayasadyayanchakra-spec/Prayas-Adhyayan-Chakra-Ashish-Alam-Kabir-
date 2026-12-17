"use client";

import { useEffect, useState } from "react";

type Row = Record<string, string>;

async function updatePayment(applicationId: string, type: string, action: string, payment: Row) {
  const response = await fetch("/api/admin/applications", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ applicationId, type, action, amount: payment.amount, method: payment.method, utrReference: payment.utrReference, dueDate: payment.dueDate }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to update payment.");
}

export default function PaymentReviewPanel() {
  const [applications, setApplications] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [working, setWorking] = useState("");

  async function load() {
    const response = await fetch("/api/admin/applications");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to load payment submissions.");
    setApplications(data.applications ?? []);
    setPayments(data.payments ?? []);
  }

  useEffect(() => {
    load().catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load payments."));
  }, []);

  async function decide(payment: Row, action: "approve-payment" | "reject-payment") {
    const application = applications.find((item) => item.applicationId === payment.applicationId);
    if (!application) return;
    setWorking(payment.paymentId);
    setError("");
    try {
      await updatePayment(application.applicationId, payment.type, action, payment);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update payment.");
    } finally {
      setWorking("");
    }
  }

  const pending = payments.filter((payment) => payment.status === "Pending");
  return <section className="admin-content"><section className="admin-panel"><h2>Pending fee <em>submissions</em></h2><p className="muted">Verify submitted amount and transaction details before approving. Rejected payments remain in the audit history.</p>{error && <p className="login-error">{error}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Student</th><th>School</th><th>Fee</th><th>Amount</th><th>Method / UTR</th><th>Submitted</th><th>Decision</th></tr></thead><tbody>{pending.map((payment) => {
    const application = applications.find((item) => item.applicationId === payment.applicationId);
    return <tr key={payment.paymentId}><td>{application?.fullName ?? payment.studentId}<small>{payment.studentId || payment.applicationId}</small></td><td>{application?.school}</td><td>{payment.type}</td><td>₹{Number(payment.amount).toLocaleString("en-IN")}</td><td>{payment.method}<small>{payment.utrReference || "No UTR"}</small></td><td>{payment.createdAt}</td><td><button type="button" disabled={Boolean(working)} onClick={() => decide(payment, "approve-payment")}>{working === payment.paymentId ? "Saving…" : "Approve"}</button><button type="button" disabled={Boolean(working)} onClick={() => decide(payment, "reject-payment")}>Decline</button></td></tr>;
  })}{!pending.length && <tr><td colSpan={7}>No pending fee submissions.</td></tr>}</tbody></table></div></section></section>;
}
