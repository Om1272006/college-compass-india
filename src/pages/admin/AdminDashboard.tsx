import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  GraduationCap, ClipboardList, TrendingUp, Users, Eye, Phone, BarChart3, Activity
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface DashboardStats {
  totalColleges: number;
  totalLeads: number;
  todayLeads: number;
  weekLeads: number;
  monthLeads: number;
  newLeads: number;
  contactedLeads: number;
  interestedLeads: number;
  connectedLeads: number;
  followUpLeads: number;
  convertedLeads: number;
  notInterestedLeads: number;
  conversionRate: number;
  pendingCallbacks: number;
  featuredColleges: number;
}

// Map CRM (erp_leads) statuses to dashboard categories
function categorizeLeadStatus(status: string): keyof Omit<DashboardStats, 'totalColleges' | 'totalLeads' | 'todayLeads' | 'weekLeads' | 'monthLeads' | 'conversionRate' | 'pendingCallbacks' | 'featuredColleges'> {
  switch (status) {
    case 'new': return 'newLeads';
    case 'contacted': return 'contactedLeads';
    case 'interested': return 'interestedLeads';
    case 'connected': return 'connectedLeads';
    case 'follow_up': return 'followUpLeads';
    case 'converted': return 'convertedLeads';
    case 'not_interested':
    case 'wrong_number':
    case 'switch_off':
    case 'no_answer':
    case 'admission_another_university':
    case 'future_prospects':
    case 'connected_other_counselor':
    case 'call_back': return 'notInterestedLeads';
    default: return 'newLeads';
  }
}

export default function AdminDashboard() {
  const qc = useQueryClient();
  const [stats, setStats] = useState<DashboardStats>({
    totalColleges: 0, totalLeads: 0, todayLeads: 0, weekLeads: 0, monthLeads: 0,
    newLeads: 0, contactedLeads: 0, interestedLeads: 0, connectedLeads: 0, followUpLeads: 0,
    convertedLeads: 0, notInterestedLeads: 0, conversionRate: 0,
    pendingCallbacks: 0, featuredColleges: 0,
  });
  const [loading, setLoading] = useState(true);

  // Use react-query for proper caching and invalidation
  const { data: allLeads } = useQuery({
    queryKey: ["admin-dashboard-leads"],
    queryFn: async () => {
      let allLeads: { id: string; status: string; created_at: string }[] = [];
      const batchSize = 1000;
      let from = 0;
      while (true) {
        const { data } = await supabase.from("leads").select("id, status, created_at").is("deleted_at", null).range(from, from + batchSize - 1);
        if (!data || data.length === 0) break;
        allLeads = [...allLeads, ...data];
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allLeads;
    },
  });

  const { data: colleges } = useQuery({
    queryKey: ["admin-dashboard-colleges"],
    queryFn: async () => {
      const { count } = await supabase.from("colleges").select("id", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: featuredColleges } = useQuery({
    queryKey: ["admin-dashboard-featured"],
    queryFn: async () => {
      const { count } = await supabase.from("colleges").select("id", { count: "exact", head: true }).eq("is_featured", true);
      return count || 0;
    },
  });

  useEffect(() => {
    if (!allLeads) return;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
    const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString();

    const newLeads = allLeads.filter(l => l.status === "new").length;
    const contactedLeads = allLeads.filter(l => l.status === "contacted").length;
    const interestedLeads = allLeads.filter(l => l.status === "interested").length;
    const connectedLeads = allLeads.filter(l => l.status === "connected").length;
    const followUpLeads = allLeads.filter(l => l.status === "follow_up").length;
    const convertedLeads = allLeads.filter(l => l.status === "converted").length;
    const notInterestedLeads = allLeads.filter(l =>
      ["not_interested", "wrong_number", "switch_off", "no_answer", "admission_another_university", "future_prospects", "connected_other_counselor", "call_back"].includes(l.status)
    ).length;
    const total = allLeads.length;
    const todayLeads = allLeads.filter(l => l.created_at >= today).length;
    const weekLeads = allLeads.filter(l => l.created_at >= weekAgo).length;
    const monthLeads = allLeads.filter(l => l.created_at >= monthAgo).length;

    setStats({
      totalColleges: colleges || 0,
      totalLeads: total,
      todayLeads,
      weekLeads,
      monthLeads,
      newLeads,
      contactedLeads,
      interestedLeads,
      connectedLeads,
      followUpLeads,
      convertedLeads,
      notInterestedLeads,
      conversionRate: total > 0 ? Math.round((convertedLeads / total) * 100) : 0,
      pendingCallbacks: contactedLeads + followUpLeads,
      featuredColleges: featuredColleges || 0,
    });
    setLoading(false);
  }, [allLeads, colleges, featuredColleges]);

  const statCards = [
    { label: "Total Colleges", value: stats.totalColleges, icon: GraduationCap, color: "text-primary" },
    { label: "Total Leads", value: stats.totalLeads, icon: ClipboardList, color: "text-blue-600" },
    { label: "Today's Leads", value: stats.todayLeads, icon: Activity, color: "text-green-600" },
    { label: "This Week", value: stats.weekLeads, icon: TrendingUp, color: "text-purple-600" },
    { label: "This Month", value: stats.monthLeads, icon: BarChart3, color: "text-orange-600" },
    { label: "Conversion Rate", value: `${stats.conversionRate}%`, icon: TrendingUp, color: "text-green-600" },
    { label: "Pending Callbacks", value: stats.pendingCallbacks, icon: Phone, color: "text-yellow-600" },
    { label: "Featured Colleges", value: stats.featuredColleges, icon: Eye, color: "text-primary" },
  ];

  const leadsByStatus = [
    { label: "New", count: stats.newLeads, color: "bg-blue-500" },
    { label: "Contacted", count: stats.contactedLeads, color: "bg-yellow-500" },
    { label: "Interested", count: stats.interestedLeads, color: "bg-purple-500" },
    { label: "Connected", count: stats.connectedLeads, color: "bg-emerald-500" },
    { label: "Follow Up", count: stats.followUpLeads, color: "bg-amber-500" },
    { label: "Converted", count: stats.convertedLeads, color: "bg-green-500" },
    { label: "Not Interested", count: stats.notInterestedLeads, color: "bg-red-500" },
    { label: "Total", count: stats.totalLeads, color: "bg-muted-foreground" },
  ];

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Welcome to Aarambh Veda Admin</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-xl font-bold text-foreground">
                    {loading ? "—" : s.value}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Lead Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Lead Status Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
              {leadsByStatus.map((s) => (
                <div key={s.label} className="text-center p-4 rounded-lg bg-muted/50">
                  <div className={`h-2 w-16 mx-auto rounded-full mb-2 ${s.color}`} />
                  <p className="text-2xl font-bold text-foreground">{loading ? "—" : s.count}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
