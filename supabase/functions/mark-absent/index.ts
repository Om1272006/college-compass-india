import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Determine target date (IST)
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);

    let body: any = {};
    try { body = await req.json(); } catch { /* empty body is fine */ }

    let targetDate: Date;
    if (body?.date === "previous") {
      // Mark previous day absent
      targetDate = new Date(istNow);
      targetDate.setDate(targetDate.getDate() - 1);
    } else {
      targetDate = istNow;
    }

    const todayStr = targetDate.toISOString().split("T")[0];
    const dayStart = `${todayStr}T00:00:00+05:30`;
    const dayEnd = `${todayStr}T23:59:59+05:30`;

    // Get all ERP users (roles other than 'user')
    const { data: erpUsers, error: usersError } = await supabase
      .from("user_roles")
      .select("user_id")
      .neq("role", "user");

    if (usersError) throw usersError;
    if (!erpUsers || erpUsers.length === 0) {
      return new Response(JSON.stringify({ message: "No ERP users found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const erpUserIds = [...new Set(erpUsers.map((u) => u.user_id))];

    // Get attendance records for target date
    const { data: dayAttendance, error: attError } = await supabase
      .from("erp_attendance")
      .select("user_id")
      .gte("check_in", dayStart)
      .lte("check_in", dayEnd);

    if (attError) throw attError;

    const checkedInUserIds = new Set((dayAttendance || []).map((a) => a.user_id));

    // Find users who didn't check in
    const absentUserIds = erpUserIds.filter((id) => !checkedInUserIds.has(id));

    if (absentUserIds.length === 0) {
      return new Response(JSON.stringify({ message: "All users have records for " + todayStr, marked: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Insert absent records
    const absentRecords = absentUserIds.map((userId) => ({
      user_id: userId,
      check_in: `${todayStr}T00:00:00+05:30`,
      status: "absent",
      notes: "Auto-marked absent - no clock in",
    }));

    const { error: insertError } = await supabase
      .from("erp_attendance")
      .insert(absentRecords);

    if (insertError) throw insertError;

    return new Response(
      JSON.stringify({ message: `Marked ${absentUserIds.length} users absent for ${todayStr}`, marked: absentUserIds.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
