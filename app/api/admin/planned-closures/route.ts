import { NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return null;
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("store_planned_closures")
    .select("id,start_date,end_date,message_da,message_en,is_active")
    .order("start_date", { ascending: true });

  if (error) {
    console.error("Load planned closures failed:", error);

    return NextResponse.json(
      { error: "Kunne ikke hente planlagte lukninger." },
      { status: 500 },
    );
  }

  return NextResponse.json({ closures: data ?? [] });
}

export async function POST(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid body");
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Ugyldige oplysninger." },
      { status: 400 },
    );
  }

  const { start_date, end_date, message_da, message_en } = body;

  if (
    !isValidDate(start_date) ||
    !isValidDate(end_date) ||
    end_date < start_date
  ) {
    return NextResponse.json(
      { error: "Vælg en gyldig start- og slutdato." },
      { status: 400 },
    );
  }

  const validMessage = (value: unknown) =>
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.length <= 500);

  if (!validMessage(message_da) || !validMessage(message_en)) {
    return NextResponse.json(
      { error: "Beskeden må højst være 500 tegn." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data: overlapping, error: overlapError } = await admin
    .from("store_planned_closures")
    .select("id")
    .eq("is_active", true)
    .lte("start_date", end_date)
    .gte("end_date", start_date)
    .limit(1);

  if (overlapError) {
    console.error("Check planned closure overlap failed:", overlapError);

    return NextResponse.json(
      { error: "Kunne ikke kontrollere datoerne." },
      { status: 500 },
    );
  }

  if (overlapping?.length) {
    return NextResponse.json(
      { error: "Der findes allerede en lukning i perioden." },
      { status: 409 },
    );
  }

  const { data, error } = await admin
    .from("store_planned_closures")
    .insert({
      start_date,
      end_date,
      message_da:
        typeof message_da === "string" ? message_da.trim() || null : null,
      message_en:
        typeof message_en === "string" ? message_en.trim() || null : null,
      is_active: true,
    })
    .select("id,start_date,end_date,message_da,message_en,is_active")
    .single();

  if (error) {
    console.error("Create planned closure failed:", error);

    return NextResponse.json(
      { error: "Kunne ikke gemme lukningen." },
      { status: 500 },
    );
  }

  return NextResponse.json({ closure: data }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ugyldig anmodning." }, { status: 400 });
  }

  const id =
    body !== null && typeof body === "object" && "id" in body ? body.id : null;

  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id,
    )
  ) {
    return NextResponse.json(
      { error: "Ugyldigt luknings-ID." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("store_planned_closures")
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23P01") {
      return NextResponse.json(
        {
          error: "Der findes allerede en lukning i perioden.",
        },
        { status: 409 },
      );
    }

    console.error("Create planned closure failed:", error);

    return NextResponse.json(
      { error: "Kunne ikke gemme lukningen." },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Lukningen findes ikke eller er allerede annulleret." },
      { status: 404 },
    );
  }

  return NextResponse.json({ success: true });
}
