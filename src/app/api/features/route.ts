import { NextResponse } from "next/server";
import { canManageFeeStructures, getSession } from "@/lib/auth";
import { getFeatureFlags, updateFeatureFlag } from "@/lib/data";

const supported = new Set(["marksheet", "admitCard"]);

export async function GET(request: Request) {
  const scope = new URL(request.url).searchParams.get("scope") ?? undefined;
  try { return NextResponse.json({ features: await getFeatureFlags(scope) }); } catch { return NextResponse.json({ features: [] }); }
}

export async function PATCH(request: Request) {
  const user = getSession(request);
  if (!user || !canManageFeeStructures(user)) return NextResponse.json({ error: "Superadmin access required." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const featureKey = String(body.featureKey ?? "");
  const scope = String(body.scope ?? "All");
  if (!supported.has(featureKey) || typeof body.enabled !== "boolean") return NextResponse.json({ error: "Feature and boolean enabled value are required." }, { status: 400 });
  await updateFeatureFlag(featureKey, scope, { enabled: body.enabled ? "true" : "false", updatedBy: user.userId });
  return NextResponse.json({ ok: true });
}
