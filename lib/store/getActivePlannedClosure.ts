import { createAdminClient } from "@/lib/supabase/admin";

export type PlannedClosure = {
  id: string;
  start_date: string;
  end_date: string;
  message_da: string | null;
  message_en: string | null;
};

const STORE_TIME_ZONE = "Europe/Copenhagen";

function getCopenhagenDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Could not determine Copenhagen date.");
  }

  return `${year}-${month}-${day}`;
}

export async function getActivePlannedClosure(): Promise<PlannedClosure | null> {
  const today = getCopenhagenDate();

  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("store_planned_closures")
    .select("id,start_date,end_date,message_da,message_en")
    .eq("is_active", true)
    .lte("start_date", today)
    .gte("end_date", today)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load planned closures: ${error.message}`);
  }

  return (data as PlannedClosure | null) ?? null;
}
