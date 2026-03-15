import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GraduationCap, TrendingUp, IndianRupee, Users } from "lucide-react";
import { format } from "date-fns";

export default function AdmissionsPage() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const { data: admissions, isLoading } = useQuery({
    queryKey: ["erp-admissions", user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("*")
        .eq("status", "converted" as any)
        .order("updated_at", { ascending: false });

      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }

      const { data } = await query;
      return data || [];
    },
  });

  // Get profiles for assigned counselors
  const { data: profiles } = useQuery({
    queryKey: ["team-profiles-admissions"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  const getCounselorName = (userId: string | null) => {
    if (!userId) return "—";
    const p = profiles?.find(p => p.user_id === userId);
    return p?.full_name || p?.email?.split("@")[0] || "—";
  };

  const totalAdmissions = admissions?.length || 0;

  // Group by counselor for performance
  const counselorStats: Record<string, { name: string; count: number }> = {};
  admissions?.forEach((a) => {
    const key = a.assigned_to || "unassigned";
    if (!counselorStats[key]) {
      counselorStats[key] = { name: getCounselorName(a.assigned_to), count: 0 };
    }
    counselorStats[key].count += 1;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <GraduationCap className="h-6 w-6 text-primary" /> Admission Tracking
        </h1>
        <p className="text-sm text-muted-foreground">{totalAdmissions} total admissions completed</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600"><GraduationCap className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalAdmissions}</p>
              <p className="text-xs text-muted-foreground">Total Admissions</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600"><TrendingUp className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">
                {admissions?.filter(a => {
                  const d = new Date(a.updated_at);
                  return d.getMonth() === new Date().getMonth() && d.getFullYear() === new Date().getFullYear();
                }).length || 0}
              </p>
              <p className="text-xs text-muted-foreground">This Month</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600"><Users className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{Object.keys(counselorStats).length}</p>
              <p className="text-xs text-muted-foreground">Counselors Contributing</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Counselor Breakdown (Admin only) */}
      {isErpAdmin && Object.keys(counselorStats).length > 0 && (
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground">Admissions by Counselor</h3>
          <div className="space-y-3">
            {Object.entries(counselorStats)
              .sort(([, a], [, b]) => b.count - a.count)
              .map(([key, { name, count }]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-sm text-foreground w-32 shrink-0">{name}</span>
                  <div className="flex-1 bg-muted rounded-full h-6 overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full flex items-center justify-end pr-2"
                      style={{ width: `${Math.max((count / totalAdmissions) * 100, 10)}%` }}
                    >
                      <span className="text-xs font-bold text-white">{count}</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      )}

      {/* Admissions Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Source</TableHead>
              {isErpAdmin && <TableHead>Counselor</TableHead>}
              <TableHead>Admission Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={isErpAdmin ? 7 : 6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : admissions?.length === 0 ? (
              <TableRow><TableCell colSpan={isErpAdmin ? 7 : 6} className="text-center py-8 text-muted-foreground">No admissions yet</TableCell></TableRow>
            ) : (
              admissions?.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-foreground">{a.name}</TableCell>
                  <TableCell className="text-sm">{a.phone || "—"}</TableCell>
                  <TableCell className="text-sm">{a.company || "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.source || "—"}</TableCell>
                  {isErpAdmin && <TableCell className="text-sm">{getCounselorName(a.assigned_to)}</TableCell>}
                  <TableCell className="text-sm text-muted-foreground">{format(new Date(a.updated_at), "dd MMM yyyy")}</TableCell>
                  <TableCell>
                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 text-[10px] border-0">
                      Admission Done
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
