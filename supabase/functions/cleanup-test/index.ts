import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const today = new Date().toISOString().split("T")[0];
  
  const { error } = await supabase
    .from("erp_attendance")
    .delete()
    .eq("status", "absent")
    .gte("check_in", `${today}T00:00:00Z`)
    .lte("check_in", `${today}T23:59:59Z`);

  return new Response(JSON.stringify({ error: error?.message, done: !error }), {
    headers: { "Content-Type": "application/json" },
  });
});
