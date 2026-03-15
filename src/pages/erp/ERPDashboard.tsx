import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Phone, TrendingUp, Target, Activity, Clock, ArrowRight, GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { format } from "date-fns";

const statusLabels: Record<string, string> = {
  new: "New Lead",
  contacted: "Connected",
  interested: "Interested",
  follow_up: "Follow Up",
  converted: "Admission Done",
  not_interested: "Not Interested",
};

const funnelColors: Record<string, string> = {
  new: "bg-blue-500",
  contacted: "bg-yellow-500",
  interested: "bg-purple-500",
  follow_up: "bg-orange-500",
  converted: "bg-green-500",
  not_interested: "bg-red-400",
};

export default function ERPDashboard() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const { data: stats } = useQuery({
    queryKey: ["erp-dashboard-stats", user?.id],
    queryFn: async () => {
      // Get lead counts by status
      const { data: leads } = await supabase.from("erp_leads").select("status, assigned_to, created_at");
      const { count: callsToday } = await supabase
        .from("erp_call_logs")
        .select("*", { count: "exact", head: true })
        .gte("created_at", new Date().toISOString().split("T")[0]);

      const myLeads = isErpAdmin ? leads : leads?.filter(l => l.assigned_to === user?.id);
      const statusCounts: Record<string, number> = {};
      myLeads?.forEach(l => {
        statusCounts[l.status] = (statusCounts[l.status] || 0) + 1;
      });

      // Today's leads
      const todayStr = new Date().toISOString().split("T")[0];
      const todayLeads = myLeads?.filter(l => l.created_at?.startsWith(todayStr)).length || 0;

      return {
        total: myLeads?.length || 0,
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
      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }
      const { data } = await query;
      return data || [];
    },
  });

  const { data: recentCalls } = useQuery({
    queryKey: ["erp-recent-calls", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_call_logs")
        .select("id, notes, outcome, created_at, lead_id")
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
  });

  const funnelStages = ["new", "contacted", "interested", "follow_up", "converted"];
  const maxCount = Math.max(...funnelStages.map(s => stats?.statusCounts[s] || 0), 1);

  const statCards = [
    { label: "Total Leads", value: stats?.total || 0, icon: Target, color: "text-primary" },
    { label: "Today's Leads", value: stats?.todayLeads || 0, icon: TrendingUp, color: "text-blue-500" },
    { label: "Calls Today", value: stats?.callsToday || 0, icon: Phone, color: "text-orange-500" },
    { label: "Admissions", value: stats?.converted || 0, icon: GraduationCap, color: "text-green-500" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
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

      {/* Lead Funnel */}
      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground">Lead Funnel</h3>
          <Link to="/erp/calling" className="text-xs text-primary hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="space-y-3">
          {funnelStages.map((stage) => {
            const count = stats?.statusCounts[stage] || 0;
            const width = Math.max((count / maxCount) * 100, 8);
            return (
              <div key={stage} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-24 shrink-0">{statusLabels[stage]}</span>
                <div className="flex-1 bg-muted rounded-full h-7 overflow-hidden">
                  <div
                    className={`h-full ${funnelColors[stage]} rounded-full flex items-center justify-end pr-2 transition-all duration-500`}
                    style={{ width: `${width}%` }}
                  >
                    <span className="text-xs font-bold text-white">{count}</span>
                  </div>
                </div>
              </div>
            );
          })}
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
                  <Badge variant="outline" className="text-xs">
                    {statusLabels[lead.status] || lead.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Quick Actions */}
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/erp/calling" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">
              📞 Start Calling
            </Link>
            <Link to="/erp/followups" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">
              🔔 Follow-ups
            </Link>
            <Link to="/erp/attendance" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">
              ✅ Check In
            </Link>
            <Link to="/erp/admissions" className="p-3 rounded-lg bg-muted hover:bg-primary/10 text-center text-sm font-medium transition-colors text-foreground">
              🎓 Admissions
            </Link>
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
    </div>
  );
}
