import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, Trophy, Users, Phone, Target } from "lucide-react";

const statusLabels: Record<string, string> = {
  new: "New Lead", contacted: "Connected", interested: "Interested",
  follow_up: "Follow Up", converted: "Admission Done", not_interested: "Not Interested",
};

interface CounselorPerf {
  userId: string;
  name: string;
  totalLeads: number;
  connected: number;
  interested: number;
  admissions: number;
  callsToday: number;
  conversionRate: number;
}

export default function PerformancePage() {
  const { hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const { data: profiles } = useQuery({
    queryKey: ["perf-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
  });

  const { data: allLeads } = useQuery({
    queryKey: ["perf-all-leads"],
    queryFn: async () => {
      const { data } = await supabase.from("erp_leads").select("assigned_to, status");
      return data || [];
    },
  });

  const { data: todayCalls } = useQuery({
    queryKey: ["perf-today-calls"],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_call_logs")
        .select("user_id")
        .gte("created_at", new Date().toISOString().split("T")[0]);
      return data || [];
    },
  });

  // Build counselor performance data
  const counselorPerf: CounselorPerf[] = [];
  const counselorMap = new Map<string, CounselorPerf>();

  allLeads?.forEach((lead) => {
    if (!lead.assigned_to) return;
    if (!counselorMap.has(lead.assigned_to)) {
      const profile = profiles?.find(p => p.user_id === lead.assigned_to);
      counselorMap.set(lead.assigned_to, {
        userId: lead.assigned_to,
        name: profile?.full_name || profile?.email?.split("@")[0] || "Unknown",
        totalLeads: 0,
        connected: 0,
        interested: 0,
        admissions: 0,
        callsToday: 0,
        conversionRate: 0,
      });
    }
    const perf = counselorMap.get(lead.assigned_to)!;
    perf.totalLeads++;
    if (lead.status === "contacted") perf.connected++;
    if (lead.status === "interested") perf.interested++;
    if (lead.status === "converted") perf.admissions++;
  });

  todayCalls?.forEach((call) => {
    if (counselorMap.has(call.user_id)) {
      counselorMap.get(call.user_id)!.callsToday++;
    }
  });

  counselorMap.forEach((perf) => {
    perf.conversionRate = perf.totalLeads > 0
      ? Math.round((perf.admissions / perf.totalLeads) * 100)
      : 0;
    counselorPerf.push(perf);
  });

  counselorPerf.sort((a, b) => b.admissions - a.admissions);

  const totalLeads = allLeads?.length || 0;
  const totalAdmissions = counselorPerf.reduce((s, c) => s + c.admissions, 0);
  const totalCallsToday = todayCalls?.length || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" /> Counselor Performance
        </h1>
        <p className="text-sm text-muted-foreground">Manager view — team performance overview</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600"><Users className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{counselorPerf.length}</p>
              <p className="text-xs text-muted-foreground">Counselors</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary"><Target className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalLeads}</p>
              <p className="text-xs text-muted-foreground">Total Leads</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600"><Phone className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalCallsToday}</p>
              <p className="text-xs text-muted-foreground">Calls Today</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600"><Trophy className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalAdmissions}</p>
              <p className="text-xs text-muted-foreground">Total Admissions</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Performance Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold text-foreground">Team KPI Dashboard</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>Counselor</TableHead>
              <TableHead className="text-center">Leads</TableHead>
              <TableHead className="text-center">Connected</TableHead>
              <TableHead className="text-center">Interested</TableHead>
              <TableHead className="text-center">Admissions</TableHead>
              <TableHead className="text-center">Calls Today</TableHead>
              <TableHead className="text-center">Conversion %</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {counselorPerf.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No data yet</TableCell></TableRow>
            ) : (
              counselorPerf.map((c, idx) => (
                <TableRow key={c.userId}>
                  <TableCell className="font-medium text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell className="font-medium text-foreground">
                    {c.name}
                    {idx === 0 && <span className="ml-2">🏆</span>}
                  </TableCell>
                  <TableCell className="text-center font-bold text-foreground">{c.totalLeads}</TableCell>
                  <TableCell className="text-center">{c.connected}</TableCell>
                  <TableCell className="text-center">{c.interested}</TableCell>
                  <TableCell className="text-center">
                    <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-0">
                      {c.admissions}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">{c.callsToday}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={
                      c.conversionRate > 10 ? "text-green-600 border-green-300" :
                      c.conversionRate > 5 ? "text-yellow-600 border-yellow-300" :
                      "text-muted-foreground"
                    }>
                      {c.conversionRate}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Daily Target Benchmarks */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Daily Target Benchmarks</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          {[
            { label: "Calls/Day", target: "300", icon: "📞" },
            { label: "Connections/Day", target: "60–80", icon: "🤝" },
            { label: "Interested/Day", target: "15–20", icon: "⭐" },
            { label: "Admissions/Month", target: "3–5", icon: "🎓" },
          ].map((t) => (
            <div key={t.label} className="p-4 rounded-lg bg-muted/50">
              <p className="text-2xl mb-1">{t.icon}</p>
              <p className="text-lg font-bold text-foreground">{t.target}</p>
              <p className="text-xs text-muted-foreground">{t.label}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
