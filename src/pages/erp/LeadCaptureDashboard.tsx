import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, TrendingUp, Target, GraduationCap, Globe, Phone as PhoneIcon,
  MessageSquare, UserPlus, ArrowRight, BarChart3, PieChart
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart as RechartsPieChart, Pie, Legend, LineChart, Line, CartesianGrid
} from "recharts";
import { useState, useMemo } from "react";
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval } from "date-fns";

const sourceLabels: Record<string, string> = {
  website: "Website",
  facebook: "Facebook Ads",
  instagram: "Instagram Ads",
  google: "Google Ads",
  referral: "Referral",
  walkin: "Walk-in",
  whatsapp: "WhatsApp",
  manual: "Manual Entry",
};

import { erpStatusLabels as statusLabels } from "@/utils/leadStatusConstants";

const statusColors: Record<string, string> = {
  new: "#3b82f6",
  contacted: "#eab308",
  interested: "#a855f7",
  connected: "#10b981",
  call_back: "#f97316",
  wrong_number: "#ef4444",
  connected_other_counselor: "#06b6d4",
  future_prospects: "#6366f1",
  switch_off: "#6b7280",
  no_service: "#64748b",
  admission_another_university: "#f43f5e",
  follow_up: "#f59e0b",
  converted: "#22c55e",
  not_interested: "#ef4444",
};

const sourceColors = ["#3b82f6", "#e74694", "#f97316", "#22c55e", "#a855f7", "#eab308", "#06b6d4", "#8b5cf6"];

const courseOptions = [
  "MBA", "BBA", "BCA", "MCA", "Data Science", "Digital Marketing",
  "B.Tech", "M.Tech", "B.Com", "M.Com", "BA", "MA", "B.Sc", "M.Sc",
  "LLB", "LLM", "MBBS", "BDS", "B.Pharm", "M.Pharm", "BPT", "MPT",
  "B.Ed", "M.Ed", "BHM", "PGDM", "PhD",
];

export default function LeadCaptureDashboard() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const [dateRange, setDateRange] = useState("30");

  const { data: allLeads } = useQuery({
    queryKey: ["lead-capture-all", user?.id, dateRange],
    queryFn: async () => {
      const fromDate = subDays(new Date(), parseInt(dateRange)).toISOString();
      let query = supabase
        .from("erp_leads")
        .select("*")
        .gte("created_at", fromDate)
        .order("created_at", { ascending: false })
        .limit(500); // Limit to prevent page unresponsiveness
      if (!isErpAdmin) query = query.eq("assigned_to", user?.id || "");
      const { data } = await query;
      return data || [];
    },
  });

  const stats = useMemo(() => {
    if (!allLeads) return null;
    const total = allLeads.length;
    const today = new Date().toISOString().split("T")[0];
    const todayLeads = allLeads.filter(l => l.created_at?.startsWith(today)).length;
    const thisWeekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekLeads = allLeads.filter(l => new Date(l.created_at) >= thisWeekStart).length;
    const converted = allLeads.filter(l => l.status === "converted").length;
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;

    // By source
    const bySource: Record<string, number> = {};
    allLeads.forEach(l => {
      const src = l.source || "unknown";
      bySource[src] = (bySource[src] || 0) + 1;
    });

    // By course
    const byCourse: Record<string, number> = {};
    allLeads.forEach(l => {
      const course = l.company || "Unknown";
      byCourse[course] = (byCourse[course] || 0) + 1;
    });

    // By status
    const byStatus: Record<string, number> = {};
    allLeads.forEach(l => {
      byStatus[l.status] = (byStatus[l.status] || 0) + 1;
    });

    // Daily trend (last 14 days)
    const days = eachDayOfInterval({ start: subDays(new Date(), 13), end: new Date() });
    const dailyTrend = days.map(day => {
      const dayStr = format(day, "yyyy-MM-dd");
      const count = allLeads.filter(l => l.created_at?.startsWith(dayStr)).length;
      return { date: format(day, "dd MMM"), count };
    });

    return { total, todayLeads, weekLeads, converted, conversionRate, bySource, byCourse, byStatus, dailyTrend };
  }, [allLeads]);

  const sourceChartData = useMemo(() => {
    if (!stats) return [];
    return Object.entries(stats.bySource)
      .map(([key, value]) => ({ name: sourceLabels[key] || key, value }))
      .sort((a, b) => b.value - a.value);
  }, [stats]);

  const courseChartData = useMemo(() => {
    if (!stats) return [];
    return Object.entries(stats.byCourse)
      .map(([key, value]) => ({ name: key, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [stats]);

  const statusChartData = useMemo(() => {
    if (!stats) return [];
    return Object.entries(stats.byStatus).map(([key, value]) => ({
      name: statusLabels[key] || key,
      value,
      fill: statusColors[key] || "#94a3b8",
    }));
  }, [stats]);

  const kpiCards = [
    { label: "Total Leads", value: stats?.total || 0, icon: Target, color: "text-primary", bg: "bg-primary/10" },
    { label: "Today's Leads", value: stats?.todayLeads || 0, icon: TrendingUp, color: "text-blue-500", bg: "bg-blue-500/10" },
    { label: "This Week", value: stats?.weekLeads || 0, icon: Users, color: "text-purple-500", bg: "bg-purple-500/10" },
    { label: "Converted", value: stats?.converted || 0, icon: GraduationCap, color: "text-green-500", bg: "bg-green-500/10" },
    { label: "Conversion Rate", value: `${stats?.conversionRate || 0}%`, icon: BarChart3, color: "text-orange-500", bg: "bg-orange-500/10" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Lead Capture Dashboard</h1>
          <p className="text-sm text-muted-foreground">Monitor all incoming student leads and conversions</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Link to="/erp/lead-capture/list">
            <Button size="sm" variant="outline">
              View All Leads <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
          <Link to="/erp/lead-capture/add">
            <Button size="sm">
              <UserPlus className="h-4 w-4 mr-1" /> Add Lead
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.label} className="p-4 border-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${kpi.bg}`}>
                <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
                <p className="text-xs text-muted-foreground">{kpi.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Daily Lead Trend */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold text-foreground mb-4">Daily Lead Trend</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats?.dailyTrend || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  color: "hsl(var(--popover-foreground))",
                }}
              />
              <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ fill: "hsl(var(--primary))", r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Leads by Source */}
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Leads by Source</h3>
            <PieChart className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsPieChart>
                <Pie
                  data={sourceChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {sourceChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={sourceColors[index % sourceColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </RechartsPieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {sourceChartData.map((item, i) => (
              <div key={item.name} className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: sourceColors[i % sourceColors.length] }} />
                <span className="text-muted-foreground">{item.name}:</span>
                <span className="font-medium text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Leads by Course */}
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Leads by Course</h3>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseChartData} layout="vertical" margin={{ left: 10 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    color: "hsl(var(--popover-foreground))",
                  }}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Lead Status Pipeline */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold text-foreground mb-4">Lead Status Pipeline</h3>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {statusChartData.map((item) => (
            <div key={item.name} className="text-center p-4 rounded-xl bg-muted/50">
              <div className="w-3 h-3 rounded-full mx-auto mb-2" style={{ backgroundColor: item.fill }} />
              <p className="text-2xl font-bold text-foreground">{item.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{item.name}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Recent Leads */}
      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground">Recent Leads</h3>
          <Link to="/erp/lead-capture/list" className="text-xs text-primary hover:underline">View All →</Link>
        </div>
        <div className="space-y-3">
          {allLeads?.slice(0, 8).map((lead, idx) => (
            <Link
              key={lead.id}
              to={`/erp/lead-capture/${lead.id}`}
              className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors border-b border-border last:border-0"
            >
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-muted-foreground w-16">AV{String(idx + 1).padStart(4, "0")}</span>
                <div>
                  <p className="text-sm font-medium text-foreground">{lead.name}</p>
                  <p className="text-xs text-muted-foreground">{lead.phone} • {lead.company || "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={`text-[10px] border-0 ${
                  lead.status === "new" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" :
                  lead.status === "converted" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                  lead.status === "interested" ? "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {statusLabels[lead.status] || lead.status}
                </Badge>
                <span className="text-xs text-muted-foreground">{format(new Date(lead.created_at), "dd MMM")}</span>
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
