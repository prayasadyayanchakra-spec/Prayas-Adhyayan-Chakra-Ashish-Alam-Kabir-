import { NextResponse } from "next/server";
import { getSession, type AuthUser } from "@/lib/auth";
import { appendPrintRequest, getPrintRequests, updatePrintRequest, uploadPrintSubmission } from "@/lib/data";
import { scopeKey, scopeMatches } from "@/lib/organization";

const bookRallyScope = "prayas-book-rally";
const requestStatuses = new Set(["Pending", "Reviewing", "Accepted", "Rejected", "Completed"]);
const allowedMimeTypes = new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
const allowedExtensions = new Set(["pdf", "doc", "docx"]);
const maxFileBytes = 20 * 1024 * 1024;

function canManagePrintRequests(user: AuthUser | null) {
  return Boolean(user && (user.role === "Superadmin" || (user.role === "InitiativeAdmin" && scopeMatches(user.scope, bookRallyScope))));
}

export async function GET(request: Request) {
  const user = getSession(request);
  if (!canManagePrintRequests(user)) return NextResponse.json({ error: "Prayas Book Rally admin access required." }, { status: 403 });
  const requested = new URL(request.url).searchParams.get("scope") ?? bookRallyScope;
  if (scopeKey(requested) !== bookRallyScope && user?.role !== "Superadmin") return NextResponse.json({ error: "Invalid initiative scope." }, { status: 400 });
  return NextResponse.json({ requests: await getPrintRequests(bookRallyScope) });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const bookTitle = String(form.get("bookTitle") ?? "").trim();
  const author = String(form.get("author") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const contactName = String(form.get("contactName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const address = String(form.get("address") ?? "").trim();
  const quantity = Number(form.get("quantity") ?? 1);
  const file = form.get("file");
  if (!bookTitle || !author || !description || !contactName || !phone || !address || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return NextResponse.json({ error: "Book details, contact details and a valid print quantity are required." }, { status: 400 });
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address or leave it blank." }, { status: 400 });
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Upload a PDF, DOC or DOCX book file." }, { status: 400 });
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.size > maxFileBytes || !allowedExtensions.has(extension) || (file.type && !allowedMimeTypes.has(file.type))) return NextResponse.json({ error: "The book file must be PDF, DOC or DOCX and no larger than 20 MB." }, { status: 400 });

  const requestId = crypto.randomUUID();
  const now = new Date().toISOString();
  const upload = await uploadPrintSubmission(requestId, bookRallyScope, file);
  await appendPrintRequest([requestId, bookRallyScope, bookTitle, author, description, String(quantity), contactName, email, phone, address, upload.links.join("\n"), "Pending", now, now, ""]);
  return NextResponse.json({ ok: true, requestId, status: "Pending" });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!canManagePrintRequests(user)) return NextResponse.json({ error: "Prayas Book Rally admin access required." }, { status: 403 });
  if (!user) return NextResponse.json({ error: "Prayas Book Rally admin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const requestId = String(body.requestId ?? "");
  const status = String(body.status ?? "");
  if (!requestId || !requestStatuses.has(status)) return NextResponse.json({ error: "Request ID and valid status are required." }, { status: 400 });
  const item = (await getPrintRequests(bookRallyScope)).find((candidate) => candidate.requestId === requestId);
  if (!item) return NextResponse.json({ error: "Print request not found." }, { status: 404 });
  await updatePrintRequest(requestId, { status, handledBy: user.userId, updatedAt: new Date().toISOString() });
  return NextResponse.json({ ok: true, status });
}
