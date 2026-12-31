import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, Trophy, Users, Phone, Target, Filter, TrendingUp } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  FunnelChart, Funnel, LabelList, Cell
} from "recharts";
import { isToday, isWithinInterval, parseISO, startOfDay, endOfDay } from "date-fns";

interface CounselorPerf {
  userId: string;
  name: string;
  totalLeads: number;
  connected: number;
  interested: number;
  followUp: number;
  admissions: number;
  notInterested: number;
  callsToday: number;
  totalCalls: number;
  leadsContacted: number;
  conversionRate: number;
}

const FUNNEL_COLORS = ["#3b82f6", "#eab308", "#a855f7", "#22c55e"];

export default function PerformancePage() {
  const { hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [counselorFilter, setCounselorFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");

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
      const { data } = await supabase.from("erp_leads").select("assigned_to, status, company, created_at");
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

  const { data: allCalls } = useQuery({
    queryKey: ["perf-all-calls"],
    queryFn: async () => {
      const { data } = await supabase.from("erp_call_logs").select("user_id, lead_id, created_at");
      return data || [];
    },
  });

  // Filter leads by date range and course
  const filteredLeads = useMemo(() => {
    let leads = allLeads || [];
    if (dateFrom) {
      const from = startOfDay(parseISO(dateFrom));
      leads = leads.filter(l => new Date(l.created_at) >= from);
    }
    if (dateTo) {
      const to = endOfDay(parseISO(dateTo));
      leads = leads.filter(l => new Date(l.created_at) <= to);
    }
    if (courseFilter !== "all") {
      leads = leads.filter(l => l.company === courseFilter);
    }
    return leads;
  }, [allLeads, dateFrom, dateTo, courseFilter]);

  // Filter calls by date range
  const filteredCalls = useMemo(() => {
    let calls = allCalls || [];
    if (dateFrom) {
      const from = startOfDay(parseISO(dateFrom));
      calls = calls.filter(c => new Date(c.created_at) >= from);
    }
    if (dateTo) {
      const to = endOfDay(parseISO(dateTo));
      calls = calls.filter(c => new Date(c.created_at) <= to);
    }
    return calls;
  }, [allCalls, dateFrom, dateTo]);

  // Build counselor performance data
  const counselorPerf = useMemo(() => {
    const counselorMap = new Map<string, CounselorPerf>();

    filteredLeads.forEach((lead) => {
      if (!lead.assigned_to) return;
      if (!counselorMap.has(lead.assigned_to)) {
        const profile = profiles?.find(p => p.user_id === lead.assigned_to);
        counselorMap.set(lead.assigned_to, {
          userId: lead.assigned_to,
          name: profile?.full_name || profile?.email?.split("@")[0] || "Unknown",
          totalLeads: 0, connected: 0, interested: 0, followUp: 0,
          admissions: 0, notInterested: 0, callsToday: 0, totalCalls: 0,
          leadsContacted: 0, conversionRate: 0,
        });
      }
      const perf = counselorMap.get(lead.assigned_to)!;
      perf.totalLeads++;
      if (lead.status === "contacted") perf.connected++;
      if (lead.status === "interested") perf.interested++;
      if (lead.status === "follow_up") perf.followUp++;
      if (lead.status === "converted") perf.admissions++;
      if (lead.status === "not_interested") perf.notInterested++;
    });

    // Count calls per user
    const callsByUser: Record<string, Set<string>> = {};
    const callCountByUser: Record<string, number> = {};
    filteredCalls.forEach(c => {
      callCountByUser[c.user_id] = (callCountByUser[c.user_id] || 0) + 1;
      if (c.lead_id) {
        if (!callsByUser[c.user_id]) callsByUser[c.user_id] = new Set();
        callsByUser[c.user_id].add(c.lead_id);
      }
    });

    todayCalls?.forEach((call) => {
      if (counselorMap.has(call.user_id)) counselorMap.get(call.user_id)!.callsToday++;
    });

    const result: CounselorPerf[] = [];
    counselorMap.forEach((perf) => {
      perf.totalCalls = callCountByUser[perf.userId] || 0;
      perf.leadsContacted = callsByUser[perf.userId]?.size || 0;
      perf.conversionRate = perf.totalLeads > 0 ? Math.round((perf.admissions / perf.totalLeads) * 100) : 0;
      result.push(perf);
    });
    result.sort((a, b) => b.admissions - a.admissions);
    return result;
  }, [filteredLeads, filteredCalls, todayCalls, profiles]);

  // Apply counselor filter for display
  const displayPerf = counselorFilter === "all"
    ? counselorPerf
    : counselorPerf.filter(c => c.userId === counselorFilter);

  const totalLeads = displayPerf.reduce((s, c) => s + c.totalLeads, 0);
  const totalAdmissions = displayPerf.reduce((s, c) => s + c.admissions, 0);
  const totalCallsToday = displayPerf.reduce((s, c) => s + c.callsToday, 0);
  const totalCallsAll = displayPerf.reduce((s, c) => s + c.totalCalls, 0);
  const totalContacted = displayPerf.reduce((s, c) => s + c.leadsContacted, 0);
  const totalConnected = displayPerf.reduce((s, c) => s + c.connected, 0);
  const totalInterested = displayPerf.reduce((s, c) => s + c.interested, 0);
  const overallConversion = totalLeads > 0 ? Math.round((totalAdmissions / totalLeads) * 100) : 0;

  // Unique courses and counselors for filters
  const uniqueCourses = [...new Set(allLeads?.map(l => l.company).filter(Boolean))];
  const counselorOptions = counselorPerf.map(c => ({ id: c.userId, name: c.name }));

  // Charts
  const barChartData = displayPerf.map(c => ({
    name: c.name.length > 12 ? c.name.substring(0, 12) + "…" : c.name,
    Leads: c.totalLeads,
    Connected: c.connected,
    Interested: c.interested,
    Admissions: c.admissions,
  }));

  const funnelData = [
    { name: "Leads Assigned", value: totalLeads, fill: FUNNEL_COLORS[0] },
    { name: "Connected", value: totalConnected, fill: FUNNEL_COLORS[1] },
    { name: "Interested", value: totalInterested, fill: FUNNEL_COLORS[2] },
    { name: "Admission Done", value: totalAdmissions, fill: FUNNEL_COLORS[3] },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" /> Counselor Performance Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">Manager view — track productivity and performance of each counselor</p>
      </div>

      {/* Filters */}
      <Card className="p-4 border-0 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Filters</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">From Date</Label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">To Date</Label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Counselor</Label>
            <Select value={counselorFilter} onValueChange={setCounselorFilter}>
              <SelectTrigger><SelectValue placeholder="All Counselors" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Counselors</SelectItem>
                {counselorOptions.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Course</Label>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger><SelectValue placeholder="All Courses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {uniqueCourses.map(c => <SelectItem key={c!} value={c!}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: "Counselors", value: displayPerf.length, icon: Users, bg: "bg-blue-100 dark:bg-blue-900/30 text-blue-600" },
          { label: "Leads Assigned", value: totalLeads, icon: Target, bg: "bg-primary/10 text-primary" },
          { label: "Leads Contacted", value: totalContacted, icon: Phone, bg: "bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600" },
          { label: "Calls Today", value: totalCallsToday, icon: Phone, bg: "bg-orange-100 dark:bg-orange-900/30 text-orange-600" },
          { label: "Admissions", value: totalAdmissions, icon: Trophy, bg: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600" },
          { label: "Conversion Rate", value: `${overallConversion}%`, icon: TrendingUp, bg: "bg-purple-100 dark:bg-purple-900/30 text-purple-600" },
        ].map(m => (
          <Card key={m.label} className="p-4 border-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${m.bg}`}><m.icon className="h-4 w-4" /></div>
              <div>
                <p className="text-xl font-bold text-foreground">{m.value}</p>
                <p className="text-[10px] text-muted-foreground uppercase">{m.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* KPI Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold text-foreground">Counselor KPI Table</h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Counselor</TableHead>
                <TableHead className="text-center">Leads Assigned</TableHead>
                <TableHead className="text-center">Connected</TableHead>
                <TableHead className="text-center">Interested</TableHead>
                <TableHead className="text-center">Follow Up</TableHead>
                <TableHead className="text-center">Admissions</TableHead>
                <TableHead className="text-center">Not Interested</TableHead>
                <TableHead className="text-center">Total Calls</TableHead>
                <TableHead className="text-center">Leads Contacted</TableHead>
                <TableHead className="text-center">Calls/Day</TableHead>
                <TableHead className="text-center">Conversion %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayPerf.length === 0 ? (
                <TableRow><TableCell colSpan={12} className="text-center py-8 text-muted-foreground">No data available</TableCell></TableRow>
              ) : (
                displayPerf.map((c, idx) => (
                  <TableRow key={c.userId}>
                    <TableCell className="font-medium text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium text-foreground whitespace-nowrap">
                      {c.name}
                      {idx === 0 && displayPerf.length > 1 && <span className="ml-2">🏆</span>}
                    </TableCell>
                    <TableCell className="text-center font-bold text-foreground">{c.totalLeads}</TableCell>
                    <TableCell className="text-center">{c.connected}</TableCell>
                    <TableCell className="text-center">{c.interested}</TableCell>
                    <TableCell className="text-center">{c.followUp}</TableCell>
                    <TableCell className="text-center">
                      <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-0">{c.admissions}</Badge>
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">{c.notInterested}</TableCell>
                    <TableCell className="text-center">{c.totalCalls}</TableCell>
                    <TableCell className="text-center">{c.leadsContacted}</TableCell>
                    <TableCell className="text-center font-medium">{c.callsToday}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={
                        c.conversionRate > 10 ? "text-emerald-600 border-emerald-300" :
                        c.conversionRate > 5 ? "text-yellow-600 border-yellow-300" : "text-muted-foreground"
                      }>
                        {c.conversionRate}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Charts Row */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Admissions per Counselor Bar Chart */}
        {barChartData.length > 0 && (
          <Card className="p-6 border-0 shadow-sm">
            <h3 className="font-semibold mb-4 text-foreground">Performance Comparison</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Leads" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Connected" fill="#eab308" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Interested" fill="#a855f7" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Admissions" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {/* Funnel Chart */}
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Lead Conversion Funnel</h3>
          <div className="h-72">
            {totalLeads > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <FunnelChart>
                  <Tooltip />
                  <Funnel dataKey="value" data={funnelData} isAnimationActive>
                    {funnelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                    <LabelList position="right" fill="hsl(var(--foreground))" stroke="none" dataKey="name" fontSize={12} />
                    <LabelList position="center" fill="#fff" stroke="none" dataKey="value" fontSize={14} fontWeight="bold" />
                  </Funnel>
                </FunnelChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No data to display</div>
            )}
          </div>
        </Card>
      </div>

      {/* Performance Metrics per Counselor */}
      {displayPerf.length > 0 && (
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Individual Performance Metrics</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayPerf.map((c, idx) => (
              <Card key={c.userId} className="p-4 border shadow-none">
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{c.name}</p>
                    {idx === 0 && displayPerf.length > 1 && (
                      <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-0 text-[9px]">Top Performer</Badge>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold text-foreground">{c.callsToday}</p>
                    <p className="text-[10px] text-muted-foreground">Calls Today</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold text-foreground">{c.leadsContacted}</p>
                    <p className="text-[10px] text-muted-foreground">Leads Contacted</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold text-emerald-600">{c.conversionRate}%</p>
                    <p className="text-[10px] text-muted-foreground">Conversion Rate</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold text-foreground">{c.admissions}</p>
                    <p className="text-[10px] text-muted-foreground">Admissions</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </Card>
      )}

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
