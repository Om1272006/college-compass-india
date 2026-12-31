import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Phone, TrendingUp, Target, ArrowRight, GraduationCap, Type, FileText, MessageSquare, Megaphone, Building2, BookOpen, Image as ImageIcon, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

import { erpStatusLabels as statusLabels, erpFunnelStages, erpFunnelColors as funnelBarColors } from "@/utils/leadStatusConstants";

function normalizeStatus(status: string | null | undefined): string {
  if (!status) return "new";
  const n = status.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (n === "new_lead") return "new";
  return n;
}

export default function ERPDashboard() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const canManageContent =
    isErpAdmin ||
    hasRole("content_manager") ||
    hasRole("editor") ||
    hasRole("seo_manager");

  const { data: stats } = useQuery({
    queryKey: ["erp-dashboard-stats", user?.id],
    queryFn: async () => {
      // Fetch all leads in batches to avoid 1000-row limit
      let allLeads: { status: string; assigned_to: string | null; created_at: string }[] = [];
      const batchSize = 1000;
      let from = 0;
      while (true) {
        const { data } = await supabase.from("erp_leads").select("status, assigned_to, created_at").range(from, from + batchSize - 1);
        if (!data || data.length === 0) break;
        allLeads = [...allLeads, ...data];
        if (data.length < batchSize) break;
        from += batchSize;
      }

      const { count: callsToday } = await supabase
        .from("erp_call_logs")
        .select("*", { count: "exact", head: true })
        .gte("created_at", new Date().toISOString().split("T")[0]);

      const myLeads = isErpAdmin ? allLeads : allLeads.filter(l => l.assigned_to === user?.id);
      const statusCounts: Record<string, number> = {};
      myLeads.forEach(l => {
        const key = normalizeStatus(l.status);
        statusCounts[key] = (statusCounts[key] || 0) + 1;
      });

      const todayStr = new Date().toISOString().split("T")[0];
      const todayLeads = myLeads.filter(l => l.created_at?.startsWith(todayStr)).length || 0;

      return {
        total: myLeads.length || 0,
        statusCounts,
        callsToday: callsToday || 0,
        todayLeads,
        converted: statusCounts["converted"] || 0,
      };
    },
  });

  const { data: todayFollowups } = useQuery({
    queryKey: ["erp-today-followups", user?.id],
    queryFn: async () => {
      const todayStr = new Date().toISOString().split("T")[0];
      let query = supabase
        .from("erp_leads")
        .select("id, name, phone, status, next_follow_up_at, follow_up_date")
        .or(`next_follow_up_at.gte.${todayStr},follow_up_date.gte.${todayStr}`)
        .order("next_follow_up_at", { ascending: true })
        .limit(5);
      if (!isErpAdmin) query = query.eq("assigned_to", user?.id || "");
      const { data } = await query;
      return data || [];
    },
  });

  const funnelStages = erpFunnelStages;
  const funnelData = funnelStages.map((stage, idx) => ({
    name: statusLabels[stage],
    value: stats?.statusCounts[stage] || 0,
    fill: funnelBarColors[idx],
  })).filter(d => d.value > 0);

  // Calculate conversion % between stages
  const getConversionRate = (fromStage: string, toStage: string) => {
    const fromCount = stats?.statusCounts[fromStage] || 0;
    const toCount = stats?.statusCounts[toStage] || 0;
    if (fromCount === 0) return 0;
    return Math.round((toCount / fromCount) * 100);
  };

  const statCards = [
    { label: "Total Leads", value: stats?.total || 0, icon: Target, color: "text-primary" },
    { label: "Today's Leads", value: stats?.todayLeads || 0, icon: TrendingUp, color: "text-blue-500" },
    { label: "Calls Today", value: stats?.callsToday || 0, icon: Phone, color: "text-orange-500" },
    { label: "Admissions", value: stats?.converted || 0, icon: GraduationCap, color: "text-green-500" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">CRM Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Welcome back, {user?.email?.split("@")[0]}
          {isErpAdmin && <span className="ml-2 text-primary font-medium">• Manager</span>}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="p-4 border-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-muted ${stat.color}`}>
                <stat.icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Lead Funnel Chart */}
      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground">Lead Funnel</h3>
          <Link to="/erp/calling" className="text-xs text-primary hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnelData} layout="vertical" margin={{ left: 20 }}>
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value: number) => [value, "Leads"]} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {funnelData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {/* Conversion Rates */}
        <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-border">
          <div className="text-xs text-muted-foreground">
            New → Connected: <span className="font-bold text-foreground">{getConversionRate("new", "contacted")}%</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Connected → Interested: <span className="font-bold text-foreground">{getConversionRate("contacted", "interested")}%</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Interested → Admission: <span className="font-bold text-foreground">{getConversionRate("interested", "converted")}%</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Overall: <span className="font-bold text-green-600">{stats?.total ? Math.round(((stats?.converted || 0) / stats.total) * 100) : 0}%</span>
          </div>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Today's Follow-ups */}
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Today's Follow-ups</h3>
            <Link to="/erp/followups" className="text-xs text-primary hover:underline">View All</Link>
          </div>
          {todayFollowups?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No follow-ups scheduled for today</p>
          ) : (
            <div className="space-y-3">
              {todayFollowups?.map((lead) => (
                <div key={lead.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="text-sm font-medium text-foreground">{lead.name}</p>
                    <p className="text-xs text-muted-foreground">{lead.phone}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">{statusLabels[lead.status] || lead.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Quick Actions */}
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/erp/calling" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">📞 Start Calling</Link>
            <Link to="/erp/followups" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">🔔 Follow-ups</Link>
            <Link to="/erp/attendance" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">✅ Check In</Link>
            <Link to="/erp/admissions" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">🎓 Admissions</Link>
          </div>
        </Card>
      </div>

      {/* Daily KPI Tracker */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Today's KPIs</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Leads Assigned", value: stats?.total || 0, target: "—" },
            { label: "Calls Made", value: stats?.callsToday || 0, target: "300" },
            { label: "Connected", value: stats?.statusCounts?.["contacted"] || 0, target: "60" },
            { label: "Interested", value: stats?.statusCounts?.["interested"] || 0, target: "15" },
            { label: "Admissions", value: stats?.converted || 0, target: "3" },
          ].map((kpi) => (
            <div key={kpi.label} className="text-center p-3 rounded-lg bg-muted/50">
              <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
              <p className="text-xs text-muted-foreground">{kpi.label}</p>
              <p className="text-[10px] text-muted-foreground/60 mt-1">Target: {kpi.target}</p>
            </div>
          ))}
        </div>
      </Card>

      {canManageContent && (
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Website Content</h3>
            <span className="text-xs text-muted-foreground">Manage what appears on the public site</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { to: "/erp/site-content", label: "Homepage Content", icon: Type },
              { to: "/erp/blogs", label: "Blogs", icon: FileText },
              { to: "/erp/testimonials", label: "Testimonials", icon: MessageSquare },
              { to: "/erp/banners", label: "Banners", icon: Megaphone },
              { to: "/erp/colleges", label: "Colleges", icon: Building2 },
              { to: "/erp/courses", label: "Courses", icon: BookOpen },
              { to: "/erp/exams", label: "Exams", icon: GraduationCap },
              { to: "/erp/media", label: "Media Library", icon: ImageIcon },
              { to: "/erp/seo", label: "SEO Settings", icon: Search },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-2 p-3 rounded-lg bg-muted hover:bg-primary/10 text-sm font-medium text-foreground transition-colors"
              >
                <item.icon className="h-4 w-4 text-primary shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
