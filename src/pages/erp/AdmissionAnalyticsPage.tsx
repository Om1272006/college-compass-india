import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GraduationCap, TrendingUp, IndianRupee, Users, BarChart3 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from "recharts";
import { isToday, isThisWeek, isThisMonth, format, subDays } from "date-fns";

const COLORS = ["#3b82f6", "#22c55e", "#a855f7", "#f97316", "#ef4444", "#eab308", "#06b6d4", "#ec4899"];

export default function AdmissionAnalyticsPage() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");

  const { data: admissions } = useQuery({
    queryKey: ["admission-analytics", user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("*")
        .in("status", ["converted", "follow_up"] as any[])
        .order("updated_at", { ascending: false });
      if (!isErpAdmin) query = query.eq("assigned_to", user?.id || "");
      const { data } = await query;
      return data || [];
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ["team-profiles-analytics"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  const getCounselorName = (userId: string | null) => {
    if (!userId) return "Unassigned";
    const p = profiles?.find(p => p.user_id === userId);
    return p?.full_name || p?.email?.split("@")[0] || "Unknown";
  };

  const converted = admissions?.filter(a => a.status === "converted") || [];
  const totalAdmissions = converted.length;
  const todayCount = converted.filter(a => isToday(new Date(a.updated_at))).length;
  const weekCount = converted.filter(a => isThisWeek(new Date(a.updated_at))).length;
  const monthCount = converted.filter(a => isThisMonth(new Date(a.updated_at))).length;
  const inProcess = admissions?.filter(a => a.status === "follow_up").length || 0;

  // Course breakdown
  const courseMap: Record<string, number> = {};
  converted.forEach(a => { courseMap[a.company || "Other"] = (courseMap[a.company || "Other"] || 0) + 1; });
  const courseData = Object.entries(courseMap).sort(([,a],[,b]) => b - a).map(([name, value]) => ({ name, value }));

  // Daily trend (last 30 days)
  const dailyMap: Record<string, number> = {};
  for (let i = 29; i >= 0; i--) {
    dailyMap[format(subDays(new Date(), i), "dd MMM")] = 0;
  }
  converted.forEach(a => {
    const key = format(new Date(a.updated_at), "dd MMM");
    if (dailyMap[key] !== undefined) dailyMap[key]++;
  });
  const trendData = Object.entries(dailyMap).map(([date, count]) => ({ date, count }));

  // Counselor performance table
  const counselorMap: Record<string, { name: string; converted: number; inProcess: number }> = {};
  admissions?.forEach(a => {
    const key = a.assigned_to || "unassigned";
    if (!counselorMap[key]) counselorMap[key] = { name: getCounselorName(a.assigned_to), converted: 0, inProcess: 0 };
    if (a.status === "converted") counselorMap[key].converted++;
    else counselorMap[key].inProcess++;
  });
  const counselorData = Object.entries(counselorMap).sort(([,a],[,b]) => b.converted - a.converted);

  // Source breakdown
  const sourceMap: Record<string, number> = {};
  converted.forEach(a => { sourceMap[a.source || "Direct"] = (sourceMap[a.source || "Direct"] || 0) + 1; });
  const sourceData = Object.entries(sourceMap).sort(([,a],[,b]) => b - a).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" /> Admission Analytics
        </h1>
        <p className="text-sm text-muted-foreground">Comprehensive admission performance overview</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Admissions", value: totalAdmissions, icon: GraduationCap, bg: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600" },
          { label: "Today", value: todayCount, icon: TrendingUp, bg: "bg-blue-100 dark:bg-blue-900/30 text-blue-600" },
          { label: "This Week", value: weekCount, icon: TrendingUp, bg: "bg-purple-100 dark:bg-purple-900/30 text-purple-600" },
          { label: "This Month", value: monthCount, icon: TrendingUp, bg: "bg-orange-100 dark:bg-orange-900/30 text-orange-600" },
          { label: "In Process", value: inProcess, icon: Users, bg: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600" },
        ].map(m => (
          <Card key={m.label} className="p-4 border-0 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${m.bg}`}><m.icon className="h-4 w-4" /></div>
              <div>
                <p className="text-2xl font-bold text-foreground">{m.value}</p>
                <p className="text-[10px] text-muted-foreground uppercase">{m.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Trend Chart */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Admission Trend (Last 30 Days)</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} interval={4} />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} name="Admissions" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        {/* By Course */}
        {courseData.length > 0 && (
          <Card className="p-6 border-0 shadow-sm">
            <h3 className="font-semibold mb-4 text-foreground">Admissions by Course</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={courseData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                    {courseData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {/* By Source */}
        {sourceData.length > 0 && (
          <Card className="p-6 border-0 shadow-sm">
            <h3 className="font-semibold mb-4 text-foreground">Admissions by Source</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} name="Admissions" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {/* Counselor Performance Table */}
      {isErpAdmin && counselorData.length > 0 && (
        <Card className="border-0 shadow-sm overflow-hidden">
          <div className="p-6 pb-3">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4" /> Counselor-wise Performance
            </h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rank</TableHead>
                <TableHead>Counselor</TableHead>
                <TableHead className="text-center">Admissions Done</TableHead>
                <TableHead className="text-center">In Process</TableHead>
                <TableHead className="text-center">Total Pipeline</TableHead>
                <TableHead className="text-center">Conversion %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {counselorData.map(([key, stats], i) => (
                <TableRow key={key}>
                  <TableCell className="font-bold text-primary">#{i + 1}</TableCell>
                  <TableCell className="font-medium text-foreground">{stats.name}</TableCell>
                  <TableCell className="text-center font-bold text-emerald-600">{stats.converted}</TableCell>
                  <TableCell className="text-center text-yellow-600">{stats.inProcess}</TableCell>
                  <TableCell className="text-center">{stats.converted + stats.inProcess}</TableCell>
                  <TableCell className="text-center font-medium">
                    {((stats.converted / Math.max(stats.converted + stats.inProcess, 1)) * 100).toFixed(0)}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
