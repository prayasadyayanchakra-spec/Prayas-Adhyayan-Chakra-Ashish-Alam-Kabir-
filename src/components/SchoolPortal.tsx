"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { feeClassName, isSeniorClass, scopeMatches } from "@/lib/organization";

const classes = ["Ankur", "Kuhi", "Sopan", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const artsSubjects = ["Political Science", "Economics", "History", "Geography", "Education", "Logic & Philosophy", "Sociology", "Computer Science", "Mathematics", "Statistics", "Advance Assamese", "Fine Arts"];
const commerceSubjects = ["Economics", "Finance", "BMST", "Statistics", "Mathematics", "Computer Science"];
const fullDocuments = ["Marksheet of Annual Examination of Class X", "Pass certificate", "Birth certificate", "Aadhar card", "Photograph"];
const juniorDocuments = ["Birth certificate", "Aadhar card", "Photograph"];
type FeeStructure = Record<string, string>;

const schoolInfo: Record<string, { name: string; location: string; logo: string; qr: string }> = {
  "bokakhat-jatiya-bidyalay": { name: "Bokakhat Jatiya Bidyalay", location: "Bokakhat, Assam", logo: "/images/SCHOOLS/s1l.png", qr: "/images/QR/bokakhatqr.jpeg" },
  "brahmaputra-jatiya-bidyalay": { name: "Brahmaputra Jatiya Bidyalay", location: "Bokakhat, Assam", logo: "/images/SCHOOLS/s2l.png", qr: "/images/QR/brahmaputraqr.jpeg" },
  "mohuramukh-jatiya-bidyalay": { name: "Mohuramukh Jatiya Bidyalay", location: "Mohuramukh, Assam", logo: "/images/SCHOOLS/s3l.jpg", qr: "/images/QR/mohuramukhqr.jpeg" },
};

function Field({ name, label, type = "text", required = false }: { name: string; label: string; type?: string; required?: boolean }) {
  return <label className="field"><span>{label}{required && <b> *</b>}</span><input name={name} type={type} required={required} /></label>;
}

function FeeBreakdown() {
  const items = ["Admission", "Exam", "Training", "Library and Science Laboratory", "Annual Function", "Development", "Co-Curriculum", "Sports", "ID Card", "Electricity", "Office", "Total"];
  return <section className="fee-breakdown-section" id="fee-breakdown"><h2>Full fee <em>breakdown</em></h2><table className="breakdown-table"><thead><tr><th>Fee item</th><th>Admission fee</th><th>Monthly fee</th></tr></thead><tbody>{items.map((item) => <tr className={item === "Total" ? "total-row" : ""} key={item}><td>{item}</td><td>{item === "Total" ? "Total" : "As per school notice"}</td><td>{item === "Total" ? "Total" : "As per school notice"}</td></tr>)}</tbody></table></section>;
}

function SchoolAbout({ name }: { name: string }) {
  return <section className="school-about"><h2>About <em>school</em></h2><p>{name} provides caring, community-focused education with strong academic guidance, cultural learning, and opportunities for every student to grow. The school works with families and the wider community to support confident, responsible learners.</p></section>;
}

export default function SchoolPortal({ school }: { school: string }) {
  const info = schoolInfo[school] ?? schoolInfo["bokakhat-jatiya-bidyalay"];
  const [admissionOpen, setAdmissionOpen] = useState(false);
  const [className, setClassName] = useState("");
  const [stream, setStream] = useState("");
  const [artsSelection, setArtsSelection] = useState<string[]>([]);
  const [commerceSelection, setCommerceSelection] = useState<string[]>([]);
  const [scienceLanguage, setScienceLanguage] = useState("");
  const [scienceOptional, setScienceOptional] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [utrReference, setUtrReference] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [notifications, setNotifications] = useState<Record<string, string>[]>([]);

  useEffect(() => {
    fetch(`/api/fee-structures?scope=${encodeURIComponent(school)}`).then(async (response) => {
      if (!response.ok) return;
      const data = await response.json();
      setFeeStructures(data.feeStructures ?? []);
    }).catch(() => undefined);
  }, [school]);

  useEffect(() => {
    fetch(`/api/school/notifications?scope=${encodeURIComponent(school)}`).then(async (response) => {
      if (!response.ok) return;
      const data = await response.json();
      setNotifications(data.notifications ?? []);
    }).catch(() => undefined);
  }, [school]);

  function changeClass(value: string) {
    setClassName(value); setStream(""); setArtsSelection([]); setCommerceSelection([]); setScienceLanguage(""); setScienceOptional("");
  }

  function changeStream(value: string) {
    setStream(value); setArtsSelection([]); setCommerceSelection([]); setScienceLanguage(""); setScienceOptional("");
  }

  function selectedFeeForCurrentClass() {
    const selectedClass = feeClassName(className, stream);
    return feeStructures.find((fee) => scopeMatches(fee.scope, school) && fee.className === selectedClass);
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!paymentMethod) { setMessage("Select a payment method before submitting."); return; }
    if (paymentMethod !== "Cash" && !utrReference.trim()) { setMessage("Enter the UTR reference number for the UPI payment."); return; }
    if (stream === "Arts" && artsSelection.length !== 4) { setMessage("Select exactly four Arts subjects."); return; }
    if (stream === "Commerce" && commerceSelection.length !== 2) { setMessage("Select exactly two Commerce optional subjects."); return; }
    if (stream === "Science" && (!scienceLanguage || !scienceOptional)) { setMessage("Select one language and one optional Science subject."); return; }
    const configuredFee = selectedFeeForCurrentClass();
    if (!configuredFee || !Number.isFinite(Number(configuredFee.admissionFee))) { setMessage("The admission fee for this class has not been configured yet."); return; }

    const form = event.currentTarget;
    const values = new FormData(form);
    const requestData = new FormData();
    requestData.append("data", JSON.stringify({
      school, fullName: values.get("fullName"), fatherName: values.get("fatherName"), motherName: values.get("motherName"), dateOfBirth: values.get("dateOfBirth"), gender: values.get("gender"), aadharNumber: values.get("aadharNumber"), casteCategory: values.get("casteCategory"), classOfAdmission: className, stream,
      subjects: stream === "Arts" ? artsSelection : stream === "Commerce" ? ["Accountancy", "Business Studies", ...commerceSelection] : stream === "Science" ? [scienceLanguage, scienceOptional, "Physics", "Chemistry", "Mathematics"] : [],
      phone: values.get("phone"), email: values.get("email"), address: values.get("address"), pinCode: values.get("pinCode"), fatherIncome: values.get("fatherIncome"), motherIncome: values.get("motherIncome"), transport: values.get("transport") === "on", hostel: values.get("hostel") === "on", paymentMethod, utrReference, paymentAmount: configuredFee.admissionFee,
      lastInstitute: values.get("lastInstitute"), examinationName: values.get("examinationName"), board: values.get("board"), year: values.get("year"), rollNumber: values.get("rollNumber"), englishMarks: values.get("englishMarks"), milMarks: values.get("milMarks"), mathematicsMarks: values.get("mathematicsMarks"), scienceMarks: values.get("scienceMarks"), socialScienceMarks: values.get("socialScienceMarks"), electiveSubject: values.get("electiveSubject"), electiveMarks: values.get("electiveMarks"),
    }));
    values.getAll("documents").filter((file): file is File => file instanceof File && file.size > 0).forEach((file) => requestData.append("documents", file));

    setSubmitting(true);
    const response = await fetch("/api/applications", { method: "POST", body: requestData });
    const result = await response.json().catch(() => ({}));
    setSubmitting(false);
    if (!response.ok) { setMessage(result.error ?? "Unable to save the application. Please try again."); return; }
    form.reset(); setAdmissionOpen(false); setPaymentOpen(false); setPaymentMethod(""); setUtrReference(""); setClassName(""); setStream(""); setArtsSelection([]); setCommerceSelection([]); setScienceLanguage(""); setScienceOptional(""); setMessage("Application submitted successfully.");
  }

  const documents = className && !isSeniorClass(className) ? juniorDocuments : fullDocuments;
  const displayFees = feeStructures.length ? feeStructures : [{ className: "V", monthlyFee: "500", yearlyFee: "6000", admissionFee: "2000" }, { className: "X", monthlyFee: "600", yearlyFee: "7200", admissionFee: "2500" }, { className: "XI", monthlyFee: "800", yearlyFee: "9600", admissionFee: "3000" }];
  const selectedFee = selectedFeeForCurrentClass();

  return <main className="school-portal-page" data-school-theme={school}>
    <header className="portal-header"><a className="portal-brand" href="/"><Image className="school-portal-logo" src={info.logo} alt={`${info.name} logo`} width={52} height={52} /><span>{info.name}<small>{info.location} · School portal</small></span></a><a className="portal-back" href="/">← Back to PACB</a></header>
    <section className="portal-hero"><div><Image className="hero-school-logo" src={info.logo} alt={`${info.name} logo`} width={84} height={84} /><p className="eyebrow">Admissions open · {info.location}</p><h1>Begin your child’s<br /><em>learning journey</em><br />with PRAYAS.</h1><p>Our schools provide caring, community-focused education with strong academic guidance, cultural learning, and opportunities for every student to grow.</p><div className="portal-actions"><button className="button button-dark" type="button" onClick={() => setAdmissionOpen(true)}>Admission form ↗</button><a className="button button-light" href="#fees">Pay fee ↗</a></div></div></section>
    <section className="portal-content"><SchoolAbout name={info.name} /><FeeBreakdown />
      <div className="portal-columns"><div><h2>Latest <em>notifications</em></h2><div className="portal-notices">{notifications.map((notice) => <article key={notice.notificationId}><b>{notice.date}</b><h3>{notice.title}</h3>{notice.description && <p>{notice.description}</p>}{notice.link && <a href={notice.link} target="_blank" rel="noreferrer">View link →</a>}</article>)}{!notifications.length && <p className="muted">No current school notifications.</p>}</div></div><div><h2>Fee <em>structure</em></h2><div className="portal-fee"><div><b>Class</b><b>Admission</b><b>Monthly</b><b>Yearly</b><b>Installment 1</b><b>Installment 2</b><b>Installment 3</b></div>{displayFees.map((row) => { const streamFee = /^(XI|XII)-/.test(row.className); return <div key={row.className}><span>{row.className}</span><span>₹{Number(row.admissionFee || 0).toLocaleString("en-IN")}</span><span>{streamFee ? "—" : `₹${Number(row.monthlyFee || 0).toLocaleString("en-IN")}`}</span><span>₹{Number(row.yearlyFee || 0).toLocaleString("en-IN")}</span><span>{streamFee ? `₹${Number(row.installment1 || 0).toLocaleString("en-IN")}` : "—"}</span><span>{streamFee ? `₹${Number(row.installment2 || 0).toLocaleString("en-IN")}` : "—"}</span><span>{streamFee ? `₹${Number(row.installment3 || 0).toLocaleString("en-IN")}` : "—"}</span></div>; })}</div></div></div>
      {admissionOpen && <section className="portal-admission" id="admission"><h2>Admission <em>form</em></h2><p className="form-note">Complete the form below. Fields marked with * are required.</p><form className="admission-form" onSubmit={submitApplication}><div className="form-group"><h3>Student information</h3><div className="form-grid"><Field name="fullName" label="Full name" required /><Field name="fatherName" label="Father's name" required /><Field name="motherName" label="Mother's name" required /><Field name="dateOfBirth" label="Date of birth" type="date" required /><label className="field"><span>Gender *</span><select name="gender" required><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option></select></label><Field name="aadharNumber" label="Aadhar number" /><label className="field"><span>Caste category *</span><select name="casteCategory" required><option value="">Select</option><option>General</option><option>OBC</option><option>SC</option><option>ST</option></select></label><label className="field"><span>Class of admission *</span><select name="classOfAdmission" required value={className} onChange={(event) => changeClass(event.target.value)}><option value="">Select class</option>{classes.map((item) => <option key={item}>{item}</option>)}</select></label>{isSeniorClass(className) && <label className="field"><span>Stream *</span><select name="stream" required value={stream} onChange={(event) => changeStream(event.target.value)}><option value="">Select stream</option><option>Arts</option><option>Commerce</option><option>Science</option></select></label>}<Field name="phone" label="Phone number" type="tel" required /><Field name="email" label="Email (optional)" type="email" /><Field name="address" label="Address" required /><Field name="pinCode" label="PIN code" required /><Field name="fatherIncome" label="Father/guardian annual income" /><Field name="motherIncome" label="Mother/guardian annual income" /></div><p className="helper">ⓘ The income of the parents has no relation with the admission. It is necessary for school record only.</p><div className="check-row"><label><input name="transport" type="checkbox" /> Do you need transport facility?</label><label><input name="hostel" type="checkbox" /> Do you need hostel facility?</label></div></div>
        {isSeniorClass(className) && stream && <div className="form-group"><h3>{className === "XII" ? "Class XI details" : "Class X details"}</h3><div className="form-grid"><Field name="lastInstitute" label="Educational institute where you studied last" required /><Field name="examinationName" label="Examination name" required /><Field name="board" label="Board" required /><Field name="year" label="Year" required /><Field name="rollNumber" label="Roll number" required /><Field name="englishMarks" label="Marks of English" /><Field name="milMarks" label="Marks of MIL" /><Field name="mathematicsMarks" label="Marks of Mathematics" /><Field name="scienceMarks" label="Marks of Science" /><Field name="socialScienceMarks" label="Marks of Social Science" /><Field name="electiveSubject" label="Name of elective subject" /><Field name="electiveMarks" label="Marks of elective subject" /></div><div className="stream-box"><strong>Stream: {stream}</strong><p>{stream === "Science" ? "Physics, Chemistry and Mathematics are compulsory. Choose one language and one optional Science subject below." : stream === "Commerce" ? "Accountancy and Business Studies are compulsory. Choose any two optional subjects below." : "Choose any four Arts subjects below."}</p></div></div>}
        {stream === "Arts" && <div className="form-group arts-subject-selector"><h3>Arts subjects (select exactly four)</h3><div>{artsSubjects.map((subject) => <label key={subject}><input type="checkbox" checked={artsSelection.includes(subject)} onChange={(event) => setArtsSelection((current) => event.target.checked ? current.length < 4 ? [...current, subject] : current : current.filter((item) => item !== subject))} /> {subject}</label>)}</div><small>{artsSelection.length}/4 selected</small></div>}
        {stream === "Science" && <div className="form-group science-subject-selector"><h3>Science subjects</h3><div className="form-grid"><label className="field"><span>Choose one language *</span><select required value={scienceLanguage} onChange={(event) => setScienceLanguage(event.target.value)}><option value="">Select language</option><option>MIL</option><option>Alternate English</option></select></label><label className="field"><span>Choose one optional subject *</span><select required value={scienceOptional} onChange={(event) => setScienceOptional(event.target.value)}><option value="">Select optional subject</option><option>Biology</option><option>Computer Science</option></select></label></div><small>Physics, Chemistry and Mathematics are compulsory.</small></div>}
        {stream === "Commerce" && <div className="form-group commerce-subject-selector"><h3>Commerce subjects</h3><p>Compulsory: Accountancy and Business Studies</p><strong>Choose exactly two optional subjects</strong><div>{commerceSubjects.map((subject) => <label key={subject}><input type="checkbox" checked={commerceSelection.includes(subject)} onChange={(event) => setCommerceSelection((current) => event.target.checked ? current.length < 2 ? [...current, subject] : current : current.filter((item) => item !== subject))} /> {subject}</label>)}</div><small>{commerceSelection.length}/2 selected</small></div>}
        <div className="form-group"><h3>Upload documents</h3><div className="upload-grid">{documents.map((label, index) => <label className="upload" key={label}><span>0{index + 1}</span><b>{label}</b><input name="documents" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>)}</div></div>
        <section className="payment-section"><button className="button button-dark payment-open" type="button" onClick={() => setPaymentOpen(true)}>Pay admission fee ↗</button>{paymentOpen && <div className="payment-panel"><strong>Select payment method</strong><p className="fee-due">Admission fee: {selectedFee ? `₹${Number(selectedFee.admissionFee || 0).toLocaleString("en-IN")}` : className ? "Not configured for this class" : "Select a class first"}</p><div className="payment-methods"><button type="button" className={paymentMethod === "GPay" ? "active" : ""} onClick={() => setPaymentMethod("GPay")}>GPay</button><button type="button" className={paymentMethod === "Paytm" ? "active" : ""} onClick={() => setPaymentMethod("Paytm")}>Paytm</button><button type="button" className={paymentMethod === "PhonePe" ? "active" : ""} onClick={() => setPaymentMethod("PhonePe")}>PhonePe</button><button type="button" className={paymentMethod === "Cash" ? "active" : ""} onClick={() => setPaymentMethod("Cash")}>Cash</button></div>{paymentMethod && paymentMethod !== "Cash" && <div className="upi-payment"><div className="payment-qr" aria-label={`${info.name} UPI payment QR code`}><Image className="payment-qr-image" src={info.qr} alt={`${info.name} UPI payment QR code`} width={180} height={180} /></div><p>Scan this QR code with {paymentMethod} to pay the admission fee.</p><label className="field"><span>UTR reference number *</span><input required value={utrReference} onChange={(event) => setUtrReference(event.target.value)} placeholder="Enter UTR reference number" /></label></div>}{paymentMethod === "Cash" && <p className="cash-note">Cash payment selected. Submit the application and pay the admission fee at the school office.</p>}</div>}</section>
        {message && <p className={message.includes("successfully") ? "form-success" : "login-error"} role="alert">{message}</p>}<button className="button button-dark submit" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit admission application ↗"}</button></form></section>}
    </section>
    <footer className="portal-footer"><span>© 2025 {info.name} · Prayas Adhyayan Chakra</span><span>{info.location} · Equality · Justice · Fraternity</span></footer>
  </main>;
}
