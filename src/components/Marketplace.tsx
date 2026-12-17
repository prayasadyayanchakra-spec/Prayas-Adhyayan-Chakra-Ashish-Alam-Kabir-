"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type CatalogItem = { itemId: string; scope: string; category: string; title: string; description: string; price: string; stock: string; image: string; status: string };

const marketplaceDetails: Record<string, { name: string; eyebrow: string; intro: string; image: string }> = {
  "prayas-publications": { name: "Prayas Publications", eyebrow: "Books for an equitable society", intro: "Browse books selected and published by PACB. Choose a category, place an order, and the Publications team will contact you to confirm delivery.", image: "/images/Prayas/logo.jpg" },
  "prayas-book-rally": { name: "Prayas Book Rally", eyebrow: "Books belong in every hand", intro: "Find books for your reading journey or send your own manuscript for a print discussion with the Book Rally team.", image: "/images/Prayas/PRAYAS%20BOOK%20RALLY.jpeg" },
  "amar-pathar": { name: "Amar Pathar", eyebrow: "Community, memory and belonging", intro: "Explore the Amar Pathar collection of community-made items and place an order directly with the initiative.", image: "/images/AAMAR%20POTHAR/AAMARPOTHAR.jpeg" },
};

function money(value: string | number) { return `INR ${(Number(value) || 0).toLocaleString("en-IN")}`; }

export default function Marketplace({ scope }: { scope: string }) {
  const details = marketplaceDetails[scope] ?? marketplaceDetails["prayas-publications"];
  const isBookRally = scope === "prayas-book-rally";
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [orderForm, setOrderForm] = useState({ customerName: "", email: "", phone: "", address: "", quantity: "1" });
  const [printSuccess, setPrintSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/marketplace?scope=${encodeURIComponent(scope)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load the catalog.");
        if (!active) return;
        setItems(data.items ?? []);
        setCategories(data.categories ?? []);
      })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope]);

  const visibleItems = useMemo(() => activeCategory === "All" ? items : items.filter((item) => item.category === activeCategory), [activeCategory, items]);

  function openOrder(item: CatalogItem) {
    setSelectedItem(item);
    setError("");
    setSuccess("");
    setOrderForm((current) => ({ ...current, quantity: "1" }));
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedItem) return;
    setWorking(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/marketplace/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, itemId: selectedItem.itemId, ...orderForm, quantity: Number(orderForm.quantity) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to place the order.");
      setSuccess(`Order received. Reference ${data.orderId.slice(0, 8)} · Total ${money(data.totalAmount)}.`);
      setSelectedItem(null);
      setOrderForm({ customerName: "", email: "", phone: "", address: "", quantity: "1" });
      const refreshed = await fetch(`/api/marketplace?scope=${encodeURIComponent(scope)}`);
      if (refreshed.ok) { const catalog = await refreshed.json(); setItems(catalog.items ?? []); setCategories(catalog.categories ?? []); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to place the order."); } finally { setWorking(false); }
  }

  async function submitPrintRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setWorking(true); setError(""); setPrintSuccess("");
    const data = new FormData(form);
    data.set("scope", scope);
    try {
      const response = await fetch("/api/marketplace/print-requests", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to submit the print request.");
      setPrintSuccess(`Print request submitted. Reference ${result.requestId.slice(0, 8)}.`);
      form.reset();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to submit the print request."); } finally { setWorking(false); }
  }

  return <main className="marketplace-page">
    <header className="marketplace-header">
      <div className="marketplace-header-inner">
        <a className="marketplace-back" href="/">← PACB home</a>
        <div className="marketplace-identity"><img src={details.image} alt="" /><div><p className="eyebrow">{details.eyebrow}</p><h1>{details.name}</h1><p>{details.intro}</p></div></div>
      </div>
    </header>

    <section className="marketplace-shell marketplace-content">
      <div className="marketplace-section-heading"><div><p className="eyebrow">Catalog</p><h2>Explore the <em>collection.</em></h2></div><p className="marketplace-note">Orders are reviewed by the {details.name} admin before fulfilment.</p></div>
      <div className="marketplace-categories"><button className={activeCategory === "All" ? "active" : ""} type="button" onClick={() => setActiveCategory("All")}>All</button>{categories.map((category) => <button className={activeCategory === category ? "active" : ""} type="button" key={category} onClick={() => setActiveCategory(category)}>{category}</button>)}</div>
      {loading && <p className="marketplace-state">Loading catalog…</p>}
      {!loading && !visibleItems.length && <div className="marketplace-empty"><h3>The catalog is being prepared.</h3><p>The initiative admin can add categorized items from the secure admin dashboard.</p></div>}
      <div className="marketplace-grid">{visibleItems.map((item) => <article className="marketplace-card" key={item.itemId}><div className="marketplace-card-image"><img src={item.image || details.image} alt="" /></div><div className="marketplace-card-body"><span className="marketplace-card-category">{item.category}</span><h3>{item.title}</h3><p>{item.description}</p><div className="marketplace-card-footer"><strong>{money(item.price)}</strong><span>{Number(item.stock) > 0 ? `${item.stock} available` : "Out of stock"}</span></div><button className="button button-dark" type="button" disabled={Number(item.stock) < 1} onClick={() => openOrder(item)}>{Number(item.stock) < 1 ? "Out of stock" : "Order"} ↗</button></div></article>)}</div>

      {selectedItem && <section className="marketplace-order-panel"><div><p className="eyebrow">Order request</p><h2>{selectedItem.title}</h2><p>We will contact you to confirm the order and delivery details.</p></div><form className="marketplace-form" onSubmit={submitOrder}><label><span>Full name *</span><input required value={orderForm.customerName} onChange={(event) => setOrderForm({ ...orderForm, customerName: event.target.value })} /></label><label><span>Phone number *</span><input required type="tel" value={orderForm.phone} onChange={(event) => setOrderForm({ ...orderForm, phone: event.target.value })} /></label><label><span>Email</span><input type="email" value={orderForm.email} onChange={(event) => setOrderForm({ ...orderForm, email: event.target.value })} /></label><label><span>Quantity *</span><input required min="1" max={selectedItem.stock} type="number" value={orderForm.quantity} onChange={(event) => setOrderForm({ ...orderForm, quantity: event.target.value })} /></label><label className="marketplace-wide"><span>Delivery address *</span><textarea required value={orderForm.address} onChange={(event) => setOrderForm({ ...orderForm, address: event.target.value })} /></label><div className="marketplace-form-actions"><button className="button button-dark" disabled={working}>{working ? "Sending…" : "Place order ↗"}</button><button className="button button-light" type="button" onClick={() => setSelectedItem(null)}>Cancel</button></div></form></section>}

      {isBookRally && <section className="marketplace-print-panel"><div><p className="eyebrow">Book printing</p><h2>Bring your <em>book</em> to life.</h2><p>Upload a manuscript or book file with the basic details below. The Book Rally admin will review it and contact you.</p>{printSuccess && <p className="marketplace-success">{printSuccess}</p>}</div><form className="marketplace-form" onSubmit={submitPrintRequest}><label><span>Book title *</span><input name="bookTitle" required /></label><label><span>Author *</span><input name="author" required /></label><label className="marketplace-wide"><span>Book details *</span><textarea name="description" required placeholder="Tell us about the book, language and printing needs." /></label><label><span>Number of copies *</span><input name="quantity" type="number" min="1" max="1000" defaultValue="1" required /></label><label><span>Contact name *</span><input name="contactName" required /></label><label><span>Email</span><input name="email" type="email" /></label><label><span>Phone number *</span><input name="phone" type="tel" required /></label><label className="marketplace-wide"><span>Address *</span><textarea name="address" required /></label><label className="marketplace-wide"><span>Book file (PDF, DOC or DOCX; max 20 MB) *</span><input name="file" type="file" accept=".pdf,.doc,.docx" required /></label><div className="marketplace-form-actions marketplace-wide"><button className="button button-dark" disabled={working}>{working ? "Uploading…" : "Submit print request ↗"}</button></div></form></section>}
      {error && <p className="marketplace-error">{error}</p>}{success && <p className="marketplace-success">{success}</p>}
    </section>

    <footer className="marketplace-footer"><div className="marketplace-shell"><strong>{details.name}</strong><span>Managed through the PACB organization portal.</span><a href="/">Return to PACB home ↗</a></div></footer>
  </main>;
}
