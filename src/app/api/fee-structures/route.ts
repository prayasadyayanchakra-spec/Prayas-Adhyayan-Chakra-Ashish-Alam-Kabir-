import { NextResponse } from "next/server";
import { canManageFeeStructures, getSession } from "@/lib/auth";
import { feeClassName, feeClassesForScope, feeStructureOrganizations, isSangeetScope, isSeniorClass, isStreamFeeClass, sangeetInstruments } from "@/lib/organization";
import { appendFeeStructure, deleteFeeStructure, getFeeStructures, updateFeeStructure } from "@/lib/data";

function validScope(scope: string) {
  return feeStructureOrganizations.some((organization) => organization.key === scope);
}

function money(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed.toFixed(2) : null;
}

function normalizeClass(value: unknown, stream: unknown, allowedClasses: string[], allowBaseSenior = false) {
  const className = String(value ?? "").trim();
  const selectedStream = String(stream ?? "").trim();
  if (isStreamFeeClass(className)) return allowedClasses.includes(className.split("-")[0]) ? className : null;
  if (!allowedClasses.includes(className)) return null;
  if (!isSeniorClass(className)) return selectedStream ? null : className;
  const combined = feeClassName(className, selectedStream);
  return combined !== className || allowBaseSenior ? combined : null;
}

function normalizeInstrument(scope: string, value: unknown) {
  const instrument = String(value ?? "").trim();
  if (isSangeetScope(scope)) return sangeetInstruments.includes(instrument) ? instrument : null;
  return instrument ? null : "";
}

function valuesFor(body: Record<string, unknown>, className: string, scope: string, existing?: Record<string, string>) {
  const read = (field: string) => body[field] !== undefined ? body[field] : existing?.[field] ?? "";
  const admissionFee = money(read("admissionFee"));
  if (admissionFee === null) return null;

  if (isSangeetScope(scope)) {
    const monthlyFee = money(read("monthlyFee"));
    if (monthlyFee === null) return null;
    return { admissionFee, monthlyFee, yearlyFee: "", installment1: "", installment2: "", installment3: "" };
  }

  if (isStreamFeeClass(className)) {
    const yearlyFee = money(read("yearlyFee"));
    const installment1 = money(read("installment1"));
    const installment2 = money(read("installment2"));
    const installment3 = money(read("installment3"));
    if (yearlyFee === null || installment1 === null || installment2 === null || installment3 === null) return null;
    return { admissionFee, monthlyFee: "", yearlyFee, installment1, installment2, installment3 };
  }

  const monthlyFee = money(read("monthlyFee"));
  const yearlyFee = money(read("yearlyFee"));
  if (monthlyFee === null || yearlyFee === null) return null;
  return { admissionFee, monthlyFee, yearlyFee, installment1: "", installment2: "", installment3: "" };
}

export async function GET(request: Request) {
  const scope = new URL(request.url).searchParams.get("scope") ?? undefined;
  try { return NextResponse.json({ feeStructures: await getFeeStructures(scope) }); } catch { return NextResponse.json({ feeStructures: [] }); }
}

export async function POST(request: Request) {
  const user = getSession(request);
  if (!user || !canManageFeeStructures(user)) return NextResponse.json({ error: "Superadmin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const scope = String(body.scope ?? "");
  const className = normalizeClass(body.className, body.stream, feeClassesForScope(scope));
  const instrument = normalizeInstrument(scope, body.instrument);
  const values = className ? valuesFor(body, className, scope) : null;
  if (!validScope(scope) || !className || instrument === null || !values) return NextResponse.json({ error: "Scope, valid class/instrument and the required fee amounts are required." }, { status: 400 });
  const feeId = crypto.randomUUID();
  try {
    await appendFeeStructure([feeId, scope, className, values.admissionFee, values.monthlyFee, values.yearlyFee, JSON.stringify(body.breakdown ?? {}), user.userId, new Date().toISOString(), values.installment1, values.installment2, values.installment3, instrument]);
  } catch (error) {
    console.error("Fee structure append failed", error);
    return NextResponse.json({ error: "Unable to save the fee structure. Check Google Sheets write access and try again." }, { status: 503 });
  }
  return NextResponse.json({ ok: true, feeId, className });
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !canManageFeeStructures(user)) return NextResponse.json({ error: "Superadmin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const feeId = String(body.feeId ?? "");
  if (!feeId) return NextResponse.json({ error: "Fee ID is required." }, { status: 400 });
  const existing = (await getFeeStructures()).find((fee) => fee.feeId === feeId);
  if (!existing) return NextResponse.json({ error: "Fee structure not found." }, { status: 404 });
  const scope = String(body.scope ?? existing.scope);
  const className = normalizeClass(body.className ?? existing.className, body.stream, feeClassesForScope(scope), true);
  const instrument = normalizeInstrument(scope, body.instrument ?? existing.instrument);
  const values = className ? valuesFor(body, className, scope, existing) : null;
  if (!validScope(scope) || !className || instrument === null || !values) return NextResponse.json({ error: "Scope, valid class/instrument and the required fee amounts are required." }, { status: 400 });
  const changes: Record<string, string> = {
    scope,
    className,
    admissionFee: values.admissionFee,
    monthlyFee: values.monthlyFee,
    yearlyFee: values.yearlyFee,
    installment1: values.installment1,
    installment2: values.installment2,
    installment3: values.installment3,
    instrument,
    updatedBy: user.userId,
    updatedAt: new Date().toISOString(),
  };
  if (body.breakdown !== undefined || body.breakdownJson !== undefined) changes.breakdownJson = JSON.stringify(body.breakdown ?? body.breakdownJson ?? {});
  await updateFeeStructure(feeId, changes);
  return NextResponse.json({ ok: true, className });
}

export async function DELETE(request: Request) {
  const user = getSession(request);
  if (!user || !canManageFeeStructures(user)) return NextResponse.json({ error: "Superadmin access required." }, { status: 403 });
  const feeId = new URL(request.url).searchParams.get("feeId") ?? "";
  if (!feeId || !(await deleteFeeStructure(feeId))) return NextResponse.json({ error: "Fee structure not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
