import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Gauge, Users, Phone, Target, TrendingUp, Filter, GraduationCap, Zap } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { format, startOfDay, endOfDay, parseISO, startOfMonth, endOfMonth, isToday } from "date-fns";

const TARGETS = {
  callsMade: 300,
  connected: 70,   // midpoint 60-80
  interested: 17,   // midpoint 15-20
  admissionsMonth: 4, // midpoint 3-5
};

interface CounselorKPI {
  userId: string;
  name: string;
  leadsAssigned: number;
  callsMade: number;
  connectedCalls: number;
  interestedLeads: number;
  admissionsClosed: number;
  admissionsMonth: number;
  connectionRate: number;
  interestRate: number;
  admissionConversion: number;
}

function getStatusColor(actual: number, target: number): string {
  const ratio = actual / target;
  if (ratio >= 1) return "text-emerald-600";
  if (ratio >= 0.7) return "text-yellow-600";
  return "text-red-600";
}

function getStatusBg(actual: number, target: number): string {
  const ratio = actual / target;
  if (ratio >= 1) return "bg-emerald-500";
  if (ratio >= 0.7) return "bg-yellow-500";
  return "bg-red-500";
}

function getStatusBadge(actual: number, target: number) {
  const ratio = actual / target;
  if (ratio >= 1) return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-0 text-[9px]">✓ Achieved</Badge>;
  if (ratio >= 0.7) return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-0 text-[9px]">⚠ Near</Badge>;
  return <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-0 text-[9px]">✗ Below</Badge>;
}

export default function DailyKPIPage() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");

  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [counselorFilter, setCounselorFilter] = useState("all");

  const { data: profiles } = useQuery({
    queryKey: ["kpi-profiles"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
  });

  const { data: allLeads } = useQuery({
    queryKey: ["kpi-leads"],
    queryFn: async () => {
      const { data } = await supabase.from("erp_leads").select("id, assigned_to, status, created_at, updated_at");
      return data || [];
    },
  });

  const { data: allCalls } = useQuery({
    queryKey: ["kpi-calls"],
    queryFn: async () => {
      const { data } = await supabase.from("erp_call_logs").select("user_id, lead_id, outcome, created_at");
      return data || [];
    },
  });

  const kpiData = useMemo(() => {
    if (!allLeads || !allCalls || !profiles) return [];

    const dayStart = startOfDay(parseISO(selectedDate));
    const dayEnd = endOfDay(parseISO(selectedDate));
    const monthStart = startOfMonth(parseISO(selectedDate));
    const monthEnd = endOfMonth(parseISO(selectedDate));

    // Calls on selected date
    const dayCalls = allCalls.filter(c => {
      const d = new Date(c.created_at);
      return d >= dayStart && d <= dayEnd;
    });

    // Admissions this month
    const monthAdmissions = allLeads.filter(l =>
      l.status === "converted" && new Date(l.updated_at) >= monthStart && new Date(l.updated_at) <= monthEnd
    );

    // Build per-counselor data
    const map = new Map<string, CounselorKPI>();

    // Initialize with all users who have leads assigned
    const allAssignees = new Set<string>();
    allLeads.forEach(l => { if (l.assigned_to) allAssignees.add(l.assigned_to); });
    dayCalls.forEach(c => allAssignees.add(c.user_id));

    // If counselor (non-admin), only show own
    if (!isErpAdmin) {
      allAssignees.clear();
      if (user?.id) allAssignees.add(user.id);
    }

    allAssignees.forEach(uid => {
      const profile = profiles.find(p => p.user_id === uid);
      map.set(uid, {
        userId: uid,
        name: profile?.full_name || profile?.email?.split("@")[0] || "Unknown",
        leadsAssigned: 0,
        callsMade: 0,
        connectedCalls: 0,
        interestedLeads: 0,
        admissionsClosed: 0,
        admissionsMonth: 0,
        connectionRate: 0,
        interestRate: 0,
        admissionConversion: 0,
      });
    });

    // Leads assigned (total)
    allLeads.forEach(l => {
      if (l.assigned_to && map.has(l.assigned_to)) {
        map.get(l.assigned_to)!.leadsAssigned++;
        if (l.status === "interested") map.get(l.assigned_to)!.interestedLeads++;
        if (l.status === "converted") map.get(l.assigned_to)!.admissionsClosed++;
      }
    });

    // Calls made today
    dayCalls.forEach(c => {
      if (map.has(c.user_id)) {
        map.get(c.user_id)!.callsMade++;
        if (c.outcome === "answered" || c.outcome === "callback_requested") {
          map.get(c.user_id)!.connectedCalls++;
        }
      }
    });

    // Admissions this month
    monthAdmissions.forEach(l => {
      if (l.assigned_to && map.has(l.assigned_to)) {
        map.get(l.assigned_to)!.admissionsMonth++;
      }
    });

    // Calculate ratios
    const result: CounselorKPI[] = [];
    map.forEach(kpi => {
      kpi.connectionRate = kpi.callsMade > 0 ? Math.round((kpi.connectedCalls / kpi.callsMade) * 100) : 0;
      kpi.interestRate = kpi.connectedCalls > 0 ? Math.round((kpi.interestedLeads / kpi.connectedCalls) * 100) : 0;
      kpi.admissionConversion = kpi.interestedLeads > 0 ? Math.round((kpi.admissionsClosed / kpi.interestedLeads) * 100) : 0;
      result.push(kpi);
    });

    result.sort((a, b) => b.callsMade - a.callsMade);
    return result;
  }, [allLeads, allCalls, profiles, selectedDate, isErpAdmin, user?.id]);

  const displayData = counselorFilter === "all"
    ? kpiData
    : kpiData.filter(k => k.userId === counselorFilter);

  // Aggregate totals
  const totals = displayData.reduce((acc, k) => ({
    leads: acc.leads + k.leadsAssigned,
    calls: acc.calls + k.callsMade,
    connected: acc.connected + k.connectedCalls,
    interested: acc.interested + k.interestedLeads,
    admissions: acc.admissions + k.admissionsClosed,
    admissionsMonth: acc.admissionsMonth + k.admissionsMonth,
  }), { leads: 0, calls: 0, connected: 0, interested: 0, admissions: 0, admissionsMonth: 0 });

  const chartData = displayData.map(k => ({
    name: k.name.length > 10 ? k.name.substring(0, 10) + "…" : k.name,
    Calls: k.callsMade,
    Connected: k.connectedCalls,
    Interested: k.interestedLeads,
    Admissions: k.admissionsClosed,
  }));

  const isSelectedToday = isToday(parseISO(selectedDate));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Gauge className="h-6 w-6 text-primary" /> Daily KPI Tracker
        </h1>
        <p className="text-sm text-muted-foreground">
          {isErpAdmin ? "Monitor all counselors' daily productivity" : "Your daily performance metrics"}
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4 border-0 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Filters</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Date</Label>
            <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
          </div>
          {isErpAdmin && (
            <div>
              <Label className="text-xs text-muted-foreground">Counselor</Label>
              <Select value={counselorFilter} onValueChange={setCounselorFilter}>
                <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Counselors</SelectItem>
                  {kpiData.map(k => <SelectItem key={k.userId} value={k.userId}>{k.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </Card>

      {/* Aggregate KPI Cards with Progress */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Leads Assigned", value: totals.leads, target: null, icon: Target, bg: "bg-primary/10 text-primary" },
          { label: "Calls Made", value: totals.calls, target: TARGETS.callsMade * displayData.length, icon: Phone, bg: "bg-orange-100 dark:bg-orange-900/30 text-orange-600" },
          { label: "Connected", value: totals.connected, target: TARGETS.connected * displayData.length, icon: Zap, bg: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600" },
          { label: "Interested", value: totals.interested, target: TARGETS.interested * displayData.length, icon: TrendingUp, bg: "bg-purple-100 dark:bg-purple-900/30 text-purple-600" },
          { label: "Admissions (Month)", value: totals.admissionsMonth, target: TARGETS.admissionsMonth * displayData.length, icon: GraduationCap, bg: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600" },
        ].map(m => {
          const pct = m.target ? Math.min(Math.round((m.value / m.target) * 100), 100) : null;
          return (
            <Card key={m.label} className="p-4 border-0 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className={`p-2 rounded-lg ${m.bg}`}><m.icon className="h-4 w-4" /></div>
                <div>
                  <p className="text-xl font-bold text-foreground">{m.value}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">{m.label}</p>
                </div>
              </div>
              {pct !== null && (
                <div className="mt-1">
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>{pct}% of target</span>
                    <span>{m.target}</span>
                  </div>
                  <Progress value={pct} className="h-1.5" />
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Daily Performance Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">
            {isSelectedToday ? "Today's" : format(parseISO(selectedDate), "dd MMM yyyy")} Performance
          </h3>
          <div className="flex gap-2 text-[10px]">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" /> Achieved</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-yellow-500 inline-block" /> Near Target</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500 inline-block" /> Below Target</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Counselor</TableHead>
                <TableHead className="text-center">Leads Assigned</TableHead>
                <TableHead className="text-center">
                  <div>Calls Made</div>
                  <div className="text-[9px] font-normal text-muted-foreground">Target: {TARGETS.callsMade}</div>
                </TableHead>
                <TableHead className="text-center">
                  <div>Connected</div>
                  <div className="text-[9px] font-normal text-muted-foreground">Target: {TARGETS.connected}</div>
                </TableHead>
                <TableHead className="text-center">
                  <div>Interested</div>
                  <div className="text-[9px] font-normal text-muted-foreground">Target: {TARGETS.interested}</div>
                </TableHead>
                <TableHead className="text-center">
                  <div>Admissions</div>
                  <div className="text-[9px] font-normal text-muted-foreground">Month Target: {TARGETS.admissionsMonth}</div>
                </TableHead>
                <TableHead className="text-center">Connection Rate</TableHead>
                <TableHead className="text-center">Interest Rate</TableHead>
                <TableHead className="text-center">Admission Conv.</TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayData.length === 0 ? (
                <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">No data for selected date</TableCell></TableRow>
              ) : (
                displayData.map((k, idx) => {
                  // Overall status based on calls target
                  const callRatio = k.callsMade / TARGETS.callsMade;
                  return (
                    <TableRow key={k.userId}>
                      <TableCell className="font-medium text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="font-medium text-foreground whitespace-nowrap">
                        {k.name}
                        {idx === 0 && displayData.length > 1 && <span className="ml-1">🏆</span>}
                      </TableCell>
                      <TableCell className="text-center font-bold">{k.leadsAssigned}</TableCell>
                      <TableCell className="text-center">
                        <span className={`font-bold ${getStatusColor(k.callsMade, TARGETS.callsMade)}`}>{k.callsMade}</span>
                        <div className="mt-1"><Progress value={Math.min((k.callsMade / TARGETS.callsMade) * 100, 100)} className="h-1" /></div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`font-bold ${getStatusColor(k.connectedCalls, TARGETS.connected)}`}>{k.connectedCalls}</span>
                        <div className="mt-1"><Progress value={Math.min((k.connectedCalls / TARGETS.connected) * 100, 100)} className="h-1" /></div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`font-bold ${getStatusColor(k.interestedLeads, TARGETS.interested)}`}>{k.interestedLeads}</span>
                        <div className="mt-1"><Progress value={Math.min((k.interestedLeads / TARGETS.interested) * 100, 100)} className="h-1" /></div>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`font-bold ${getStatusColor(k.admissionsMonth, TARGETS.admissionsMonth)}`}>{k.admissionsMonth}</span>
                        <div className="mt-1"><Progress value={Math.min((k.admissionsMonth / TARGETS.admissionsMonth) * 100, 100)} className="h-1" /></div>
                      </TableCell>
                      <TableCell className="text-center text-sm">{k.connectionRate}%</TableCell>
                      <TableCell className="text-center text-sm">{k.interestRate}%</TableCell>
                      <TableCell className="text-center text-sm">{k.admissionConversion}%</TableCell>
                      <TableCell className="text-center">
                        {getStatusBadge(k.callsMade, TARGETS.callsMade)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Comparison Chart */}
      {isErpAdmin && chartData.length > 0 && (
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Counselor Comparison</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Connected" fill="#eab308" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Interested" fill="#a855f7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Admissions" fill="#22c55e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Individual Counselor Cards */}
      {displayData.length > 0 && (
        <div>
          <h3 className="font-semibold text-foreground mb-3">Individual Performance</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayData.map((k, idx) => (
              <Card key={k.userId} className="p-4 border shadow-none">
                <div className="flex items-center gap-2 mb-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {k.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{k.name}</p>
                    <p className="text-[10px] text-muted-foreground">{k.leadsAssigned} leads assigned</p>
                  </div>
                  {getStatusBadge(k.callsMade, TARGETS.callsMade)}
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: "Calls Made", value: k.callsMade, target: TARGETS.callsMade },
                    { label: "Connected", value: k.connectedCalls, target: TARGETS.connected },
                    { label: "Interested", value: k.interestedLeads, target: TARGETS.interested },
                    { label: "Admissions (Month)", value: k.admissionsMonth, target: TARGETS.admissionsMonth },
                  ].map(item => {
                    const pct = Math.min(Math.round((item.value / item.target) * 100), 100);
                    return (
                      <div key={item.label}>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <span className="text-muted-foreground">{item.label}</span>
                          <span className={`font-bold ${getStatusColor(item.value, item.target)}`}>{item.value}/{item.target}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${getStatusBg(item.value, item.target)}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-border text-center">
                  <div>
                    <p className="text-sm font-bold text-foreground">{k.connectionRate}%</p>
                    <p className="text-[9px] text-muted-foreground">Connection</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{k.interestRate}%</p>
                    <p className="text-[9px] text-muted-foreground">Interest</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{k.admissionConversion}%</p>
                    <p className="text-[9px] text-muted-foreground">Admission</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Targets Reference */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Daily Targets Reference</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          {[
            { label: "Calls/Day", target: "300", icon: "📞" },
            { label: "Connected/Day", target: "60–80", icon: "🤝" },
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
