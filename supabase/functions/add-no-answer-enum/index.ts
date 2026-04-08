import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    db: { schema: "public" },
  });

  // Use rpc to run raw SQL via a database function
  const { error } = await supabase.rpc("exec_sql", {
    query: "ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'no_answer';"
  });

  // Alternative: use the pg connection directly
  const dbUrl = Deno.env.get("SUPABASE_DB_URL");
  if (dbUrl) {
    const { Client } = await import("https://deno.land/x/postgres@v0.19.3/mod.ts");
    const client = new Client(dbUrl);
    try {
      await client.connect();
      await client.queryArray("ALTER TYPE public.lead_status ADD VALUE IF NOT EXISTS 'no_answer'");
      await client.end();
      return new Response(JSON.stringify({ success: true, message: "no_answer added to lead_status enum" }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  return new Response(JSON.stringify({ success: false, error: "No DB URL available" }), {
    status: 500,
    headers: { "Content-Type": "application/json" },
  });
});
