import { NextResponse } from "next/server";
import { appendApplication, appendApplicationDetails, appendPayment, getFeeStructures, uploadApplicationDocuments } from "@/lib/data";
import { admissionClasses, feeClassName, isSeniorClass, organizations } from "@/lib/organization";

const streams = new Set(["Arts", "Commerce", "Science"]);
const artsSubjects = new Set(["Political Science", "Economics", "History", "Geography", "Education", "Logic & Philosophy", "Sociology", "Computer Science", "Mathematics", "Statistics", "Advance Assamese", "Fine Arts"]);
const commerceSubjects = new Set(["Economics", "Finance", "BMST", "Statistics", "Mathematics", "Computer Science"]);

function value(body: Record<string, unknown>, key: string) { return String(body[key] ?? "").trim(); }
function average(values: string[]) {
  const numbers = values.map(Number).filter((number) => Number.isFinite(number));
  return numbers.length ? (numbers.reduce((sum, number) => sum + number, 0) / numbers.length).toFixed(2) : "";
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    let body: Record<string, unknown>;
    try { body = JSON.parse(String(form.get("data") ?? "{}")) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid application data." }, { status: 400 }); }
    const school = value(body, "school");
    const required = ["fullName", "fatherName", "motherName", "dateOfBirth", "gender", "casteCategory", "classOfAdmission", "phone", "address", "pinCode"];
    const missing = required.filter((field) => !body[field]);
    if (missing.length) return NextResponse.json({ error: `Missing fields: ${missing.join(", ")}` }, { status: 400 });
    const email = value(body, "email");
    const pinCode = value(body, "pinCode");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address or leave it blank." }, { status: 400 });
    if (!/^\d{6}$/.test(pinCode)) return NextResponse.json({ error: "PIN code must contain exactly 6 digits." }, { status: 400 });
    if (!organizations.some((organization) => organization.key === school)) return NextResponse.json({ error: "Invalid school or initiative." }, { status: 400 });

    const classOfAdmission = value(body, "classOfAdmission");
    const stream = value(body, "stream");
    const subjects = Array.isArray(body.subjects) ? [...new Set(body.subjects.map(String))] : [];
    if (!admissionClasses.includes(classOfAdmission) || (isSeniorClass(classOfAdmission) && !streams.has(stream)) || (!isSeniorClass(classOfAdmission) && stream)) return NextResponse.json({ error: "Invalid class or stream selection." }, { status: 400 });
    if (stream === "Arts" && (subjects.length !== 4 || subjects.some((subject) => !artsSubjects.has(subject)))) return NextResponse.json({ error: "Arts requires exactly four approved subjects." }, { status: 400 });
    if (stream === "Commerce" && (subjects.length !== 4 || subjects[0] !== "Accountancy" || subjects[1] !== "Business Studies" || subjects.slice(2).some((subject) => !commerceSubjects.has(subject)))) return NextResponse.json({ error: "Commerce requires Accountancy, Business Studies and exactly two approved optional subjects." }, { status: 400 });
    if (stream === "Science" && (subjects.length !== 5 || !["MIL", "Alternate English"].includes(subjects[0]) || !["Biology", "Computer Science"].includes(subjects[1]) || subjects[2] !== "Physics" || subjects[3] !== "Chemistry" || subjects[4] !== "Mathematics")) return NextResponse.json({ error: "Science requires one language, one optional subject, Physics, Chemistry and Mathematics." }, { status: 400 });

    const xiFields = ["lastInstitute", "examinationName", "board", "year", "rollNumber"];
    if (isSeniorClass(classOfAdmission)) {
      const missingXi = xiFields.filter((field) => !body[field]);
      if (missingXi.length) return NextResponse.json({ error: `Missing ${classOfAdmission === "XII" ? "Class XI" : "Class X"} details: ${missingXi.join(", ")}` }, { status: 400 });
    }
    const paymentMethod = value(body, "paymentMethod");
    if (!["GPay", "Paytm", "PhonePe", "Cash"].includes(paymentMethod)) return NextResponse.json({ error: "A payment method is required." }, { status: 400 });
    const utrReference = value(body, "utrReference");
    if (["GPay", "Paytm", "PhonePe"].includes(paymentMethod) && !utrReference) return NextResponse.json({ error: "UTR reference is required for UPI payments." }, { status: 400 });
    const fee = (await getFeeStructures(school)).find((record) => record.className === feeClassName(classOfAdmission, stream));
    const paymentAmount = Number(body.paymentAmount);
    if (!fee || !Number.isFinite(paymentAmount) || Math.abs(paymentAmount - Number(fee.admissionFee)) > 0.009) return NextResponse.json({ error: "The admission fee must exactly match the configured fee structure." }, { status: 400 });

    const applicationId = crypto.randomUUID();
    const files = form.getAll("documents").filter((item): item is File => item instanceof File && item.size > 0);
    const requiredDocumentCount = isSeniorClass(classOfAdmission) ? 5 : 3;
    const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
    if (files.length !== requiredDocumentCount || files.some((file) => file.size > 10 * 1024 * 1024 || !allowedTypes.has(file.type)) || files.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024) return NextResponse.json({ error: `Upload exactly ${requiredDocumentCount} valid documents. Files must be PDF/JPEG/PNG/WebP, max 10 MB each and 30 MB total.` }, { status: 400 });
    const documentLinks = await uploadApplicationDocuments(applicationId, school, files);
    const submittedAt = new Date().toISOString();
    await appendApplication([applicationId, school, value(body, "fullName"), value(body, "fatherName"), value(body, "motherName"), value(body, "dateOfBirth"), value(body, "gender"), value(body, "aadharNumber"), value(body, "casteCategory"), classOfAdmission, stream, subjects.join(", "), value(body, "phone"), value(body, "fatherIncome"), value(body, "motherIncome"), body.transport === true ? "Yes" : "No", body.hostel === true ? "Yes" : "No", paymentMethod, utrReference, documentLinks.join(", "), "Pending", submittedAt, email, value(body, "address"), pinCode]);
    await appendApplicationDetails([applicationId, value(body, "lastInstitute"), value(body, "examinationName"), value(body, "board"), value(body, "year"), value(body, "rollNumber"), value(body, "englishMarks"), value(body, "milMarks"), value(body, "mathematicsMarks"), value(body, "scienceMarks"), value(body, "socialScienceMarks"), value(body, "electiveSubject"), value(body, "electiveMarks"), average([value(body, "englishMarks"), value(body, "mathematicsMarks"), value(body, "scienceMarks")])]);
    await appendPayment([crypto.randomUUID(), applicationId, "", school, "Admission", paymentAmount.toFixed(2), "", "", paymentMethod, utrReference, "Pending", "", "", submittedAt]);
    return NextResponse.json({ ok: true, applicationId });
  } catch (error) {
    console.error("Application save failed", error);
    const detail = error instanceof Error ? error.message : "Unknown application save error.";
    return NextResponse.json({ error: process.env.NODE_ENV === "development" ? `Unable to save application: ${detail}` : "Unable to save application." }, { status: 500 });
  }
}
