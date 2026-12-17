"use client";

import { useEffect, useState } from "react";
import { organizations } from "@/lib/organization";

type Order = Record<string, string>;
type Session = { role: string; scope: string };
const marketplaceScopes = ["prayas-publications", "prayas-book-rally", "amar-pathar"];

function money(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

export default function MarketplaceAnalytics({ session }: { session: Session }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const scope = session.role === "Superadmin" ? "All" : session.scope;
    fetch(`/api/marketplace/orders?scope=${encodeURIComponent(scope)}`).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to load marketplace analytics.");
      setOrders(data.orders ?? []);
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load marketplace analytics."));
  }, [session.role, session.scope]);

  if (error) return <section className="admin-content"><p className="login-error">{error}</p></section>;
  const active = orders.filter((order) => order.status !== "Cancelled");
  const complete = orders.filter((order) => order.status === "Completed");
  const amount = (items: Order[]) => items.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);
  const byScope = marketplaceScopes.map((scope) => {
    const scopedOrders = active.filter((order) => order.scope === scope);
    return { scope, name: organizations.find((organization) => organization.key === scope)?.name ?? scope, orders: scopedOrders.length, gross: amount(scopedOrders), pending: scopedOrders.filter((order) => order.status === "Pending").length };
  });

  return <section className="admin-content"><section className="admin-panel"><h2>E-commerce <em>dashboard</em></h2><div className="admin-metrics finance-metrics"><article className="admin-metric"><small>Active orders</small><strong>{active.length}</strong></article><article className="admin-metric"><small>Pending orders</small><strong>{orders.filter((order) => order.status === "Pending").length}</strong></article><article className="admin-metric"><small>Completed order value</small><strong>{money(amount(complete))}</strong></article><article className="admin-metric"><small>Active order value</small><strong>{money(amount(active))}</strong></article></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Initiative</th><th>Active orders</th><th>Pending</th><th>Active value</th></tr></thead><tbody>{byScope.map((entry) => <tr key={entry.scope}><td>{entry.name}</td><td>{entry.orders}</td><td>{entry.pending}</td><td>{money(entry.gross)}</td></tr>)}</tbody></table></div></section></section>;
}
