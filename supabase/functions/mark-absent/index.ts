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

    // Get today's date range (IST - India Standard Time)
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const todayStr = istNow.toISOString().split("T")[0];
    const todayStart = `${todayStr}T00:00:00+05:30`;
    const todayEnd = `${todayStr}T23:59:59+05:30`;

    // Get all ERP users (users with roles other than 'user')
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

    // Get today's attendance records (both present and absent)
    const { data: todayAttendance, error: attError } = await supabase
      .from("erp_attendance")
      .select("user_id")
      .gte("check_in", todayStart)
      .lte("check_in", todayEnd);

    if (attError) throw attError;

    const checkedInUserIds = new Set((todayAttendance || []).map((a) => a.user_id));

    // Find users who didn't check in
    const absentUserIds = erpUserIds.filter((id) => !checkedInUserIds.has(id));

    if (absentUserIds.length === 0) {
      return new Response(JSON.stringify({ message: "All users checked in today", marked: 0 }), {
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
      JSON.stringify({ message: `Marked ${absentUserIds.length} users absent`, marked: absentUserIds.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
