import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { GraduationCap, TrendingUp, Users, IndianRupee, Search, Plus, Calendar, Building2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { format, isToday, isThisWeek, isThisMonth, startOfMonth, endOfMonth } from "date-fns";
import { toast } from "sonner";

const COLORS = ["#3b82f6", "#22c55e", "#a855f7", "#f97316", "#ef4444", "#eab308", "#06b6d4", "#ec4899"];

const COURSES = [
  "MBA", "BBA", "BCA", "MCA", "B.Tech", "M.Tech", "B.Com", "M.Com",
  "BA", "MA", "B.Sc", "M.Sc", "BDS", "MBBS", "LLB", "LLM",
  "B.Pharma", "M.Pharma", "BHM", "PGDM", "B.Ed", "Other"
];

const ADMISSION_STATUSES = [
  { value: "admission_in_process", label: "Admission In Process", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" },
  { value: "admission_done", label: "Admission Done", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400" },
  { value: "pending_payment", label: "Pending Payment", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" },
  { value: "cancelled", label: "Cancelled", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
];

function formatCurrency(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount}`;
}

export default function AdmissionsPage() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    lead_id: "", student_name: "", course: "", college: "",
    admission_status: "admission_in_process", admission_date: "",
    revenue: "", notes: ""
  });

  // Fetch admissions - leads with converted/follow_up status mapped to admission statuses
  const { data: admissions, isLoading } = useQuery({
    queryKey: ["erp-admissions-full", user?.id],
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
    queryKey: ["team-profiles-admissions"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  // Fetch available leads for linking
  const { data: availableLeads } = useQuery({
    queryKey: ["available-leads-for-admission"],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_leads")
        .select("id, name, phone, company, assigned_to")
        .not("status", "eq", "converted")
        .order("created_at", { ascending: false })
        .limit(200);
      return data || [];
    },
    enabled: showAddDialog,
  });

  const getCounselorName = (userId: string | null) => {
    if (!userId) return "—";
    const p = profiles?.find(p => p.user_id === userId);
    return p?.full_name || p?.email?.split("@")[0] || "—";
  };

  const getStatusConfig = (status: string) => {
    // Map erp_leads status to admission status display
    if (status === "converted") return ADMISSION_STATUSES.find(s => s.value === "admission_done")!;
    if (status === "follow_up") return ADMISSION_STATUSES.find(s => s.value === "admission_in_process")!;
    return ADMISSION_STATUSES.find(s => s.value === status) || ADMISSION_STATUSES[0];
  };

  // Create/Update admission (updates erp_lead status to converted)
  const saveMutation = useMutation({
    mutationFn: async (formData: typeof form) => {
      if (editingId) {
        // Update existing
        const updates: any = {
          company: formData.course,
          notes: formData.notes,
          updated_at: new Date().toISOString(),
        };
        if (formData.admission_status === "admission_done") {
          updates.status = "converted";
          updates.is_complete = true;
        } else if (formData.admission_status === "cancelled") {
          updates.status = "not_interested";
        } else {
          updates.status = "follow_up";
        }
        const { error } = await supabase.from("erp_leads").update(updates).eq("id", editingId);
        if (error) throw error;
      } else if (formData.lead_id) {
        // Convert existing lead to admission
        const updates: any = {
          company: formData.course || formData.college,
          notes: formData.notes,
          updated_at: new Date().toISOString(),
        };
        if (formData.admission_status === "admission_done") {
          updates.status = "converted";
          updates.is_complete = true;
        } else {
          updates.status = "follow_up";
        }
        const { error } = await supabase.from("erp_leads").update(updates).eq("id", formData.lead_id);
        if (error) throw error;

        // Log timeline
        await supabase.from("lead_timeline").insert({
          lead_id: formData.lead_id,
          action_type: "admission_created",
          user_id: user?.id,
          new_value: formData.admission_status,
          notes: `Admission record created. Course: ${formData.course}, College: ${formData.college}, Revenue: ₹${formData.revenue}`,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp-admissions-full"] });
      toast.success(editingId ? "Admission updated" : "Admission created");
      setShowAddDialog(false);
      setEditingId(null);
      resetForm();
    },
    onError: () => toast.error("Failed to save admission"),
  });

  const resetForm = () => setForm({
    lead_id: "", student_name: "", course: "", college: "",
    admission_status: "admission_in_process", admission_date: "",
    revenue: "", notes: ""
  });

  const openEdit = (admission: any) => {
    setEditingId(admission.id);
    setForm({
      lead_id: admission.id,
      student_name: admission.name,
      course: admission.company || "",
      college: "",
      admission_status: admission.status === "converted" ? "admission_done" : "admission_in_process",
      admission_date: admission.updated_at?.split("T")[0] || "",
      revenue: "",
      notes: admission.notes || "",
    });
    setShowAddDialog(true);
  };

  // Filtering
  const filtered = admissions?.filter(a => {
    if (courseFilter !== "all" && a.company !== courseFilter) return false;
    if (statusFilter !== "all") {
      if (statusFilter === "admission_done" && a.status !== "converted") return false;
      if (statusFilter === "admission_in_process" && a.status !== "follow_up") return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return a.name.toLowerCase().includes(q) || a.phone?.toLowerCase().includes(q) || a.company?.toLowerCase().includes(q);
    }
    return true;
  }) || [];

  // Analytics
  const totalAdmissions = admissions?.filter(a => a.status === "converted").length || 0;
  const todayAdmissions = admissions?.filter(a => a.status === "converted" && isToday(new Date(a.updated_at))).length || 0;
  const weekAdmissions = admissions?.filter(a => a.status === "converted" && isThisWeek(new Date(a.updated_at))).length || 0;
  const monthAdmissions = admissions?.filter(a => a.status === "converted" && isThisMonth(new Date(a.updated_at))).length || 0;
  const inProcess = admissions?.filter(a => a.status === "follow_up").length || 0;

  // Course breakdown
  const courseBreakdown: Record<string, number> = {};
  admissions?.filter(a => a.status === "converted").forEach(a => {
    const course = a.company || "Other";
    courseBreakdown[course] = (courseBreakdown[course] || 0) + 1;
  });
  const pieData = Object.entries(courseBreakdown).map(([name, value]) => ({ name, value }));

  // Counselor breakdown
  const counselorStats: Record<string, { name: string; total: number; converted: number }> = {};
  admissions?.forEach(a => {
    const key = a.assigned_to || "unassigned";
    if (!counselorStats[key]) counselorStats[key] = { name: getCounselorName(a.assigned_to), total: 0, converted: 0 };
    counselorStats[key].total += 1;
    if (a.status === "converted") counselorStats[key].converted += 1;
  });
  const barData = Object.entries(counselorStats)
    .sort(([, a], [, b]) => b.converted - a.converted)
    .map(([, { name, total, converted }]) => ({ name, total, converted }));

  const uniqueCourses = [...new Set(admissions?.map(a => a.company).filter(Boolean))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary" /> Admission Tracking
          </h1>
          <p className="text-sm text-muted-foreground">Track and manage student admissions</p>
        </div>
        <Dialog open={showAddDialog} onOpenChange={(o) => { setShowAddDialog(o); if (!o) { setEditingId(null); resetForm(); } }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Admission</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Admission" : "Create Admission Record"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {!editingId && (
                <div>
                  <Label>Link to Lead</Label>
                  <Select value={form.lead_id} onValueChange={(v) => {
                    const lead = availableLeads?.find(l => l.id === v);
                    setForm(f => ({ ...f, lead_id: v, student_name: lead?.name || "", course: lead?.company || "" }));
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select a lead..." /></SelectTrigger>
                    <SelectContent>
                      {availableLeads?.map(l => (
                        <SelectItem key={l.id} value={l.id}>{l.name} - {l.phone || "No phone"}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Student Name</Label>
                  <Input value={form.student_name} onChange={(e) => setForm(f => ({ ...f, student_name: e.target.value }))} />
                </div>
                <div>
                  <Label>Course</Label>
                  <Select value={form.course} onValueChange={(v) => setForm(f => ({ ...f, course: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                    <SelectContent>
                      {COURSES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>College</Label>
                  <Input value={form.college} onChange={(e) => setForm(f => ({ ...f, college: e.target.value }))} placeholder="College name" />
                </div>
                <div>
                  <Label>Admission Status</Label>
                  <Select value={form.admission_status} onValueChange={(v) => setForm(f => ({ ...f, admission_status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ADMISSION_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Admission Date</Label>
                  <Input type="date" value={form.admission_date} onChange={(e) => setForm(f => ({ ...f, admission_date: e.target.value }))} />
                </div>
                <div>
                  <Label>Revenue (₹) {form.admission_status === "admission_done" && <span className="text-destructive">*</span>}</Label>
                  <Input type="number" value={form.revenue} onChange={(e) => setForm(f => ({ ...f, revenue: e.target.value }))} placeholder="Amount" />
                </div>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional notes..." rows={3} />
              </div>
              <Button
                className="w-full"
                disabled={saveMutation.isPending || (!editingId && !form.lead_id) || (form.admission_status === "admission_done" && !form.revenue)}
                onClick={() => saveMutation.mutate(form)}
              >
                {saveMutation.isPending ? "Saving..." : editingId ? "Update Admission" : "Create Admission"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600"><GraduationCap className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalAdmissions}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Total Done</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600"><Calendar className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{todayAdmissions}</p>
              <p className="text-[10px] text-muted-foreground uppercase">Today</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600"><TrendingUp className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{weekAdmissions}</p>
              <p className="text-[10px] text-muted-foreground uppercase">This Week</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600"><TrendingUp className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{monthAdmissions}</p>
              <p className="text-[10px] text-muted-foreground uppercase">This Month</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600"><Building2 className="h-4 w-4" /></div>
            <div>
              <p className="text-2xl font-bold text-foreground">{inProcess}</p>
              <p className="text-[10px] text-muted-foreground uppercase">In Process</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid md:grid-cols-2 gap-4">
        {pieData.length > 0 && (
          <Card className="p-6 border-0 shadow-sm">
            <h3 className="font-semibold mb-4 text-foreground">Admissions by Course</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {isErpAdmin && barData.length > 0 && (
          <Card className="p-6 border-0 shadow-sm">
            <h3 className="font-semibold mb-4 text-foreground">Counselor Performance</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="converted" fill="#22c55e" name="Admission Done" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="total" fill="#3b82f6" name="Total Pipeline" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {/* Counselor Stats Table (Admin) */}
      {isErpAdmin && Object.keys(counselorStats).length > 0 && (
        <Card className="p-6 border-0 shadow-sm">
          <h3 className="font-semibold mb-4 text-foreground flex items-center gap-2">
            <Users className="h-4 w-4" /> Counselor-wise Admissions
          </h3>
          <div className="space-y-3">
            {Object.entries(counselorStats)
              .sort(([, a], [, b]) => b.converted - a.converted)
              .map(([key, { name, total, converted }]) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="text-sm text-foreground w-32 shrink-0 truncate">{name}</span>
                  <div className="flex-1 bg-muted rounded-full h-7 overflow-hidden relative">
                    <div
                      className="h-full bg-emerald-500 rounded-full flex items-center justify-end pr-2 transition-all"
                      style={{ width: `${Math.max((converted / Math.max(totalAdmissions, 1)) * 100, 12)}%` }}
                    >
                      <span className="text-xs font-bold text-white">{converted}</span>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground w-20 text-right">{total} pipeline</span>
                </div>
              ))}
          </div>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search student name, phone..." className="pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Course" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Courses</SelectItem>
            {uniqueCourses.map(c => <SelectItem key={c!} value={c!}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {ADMISSION_STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Admissions Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead ID</TableHead>
              <TableHead>Student Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Source</TableHead>
              {isErpAdmin && <TableHead>Counselor</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={isErpAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={isErpAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">No admissions found</TableCell></TableRow>
            ) : (
              filtered.map((a) => {
                const sc = getStatusConfig(a.status as string);
                return (
                  <TableRow key={a.id}>
                    <TableCell className="text-xs font-mono text-muted-foreground">{a.id.slice(0, 8).toUpperCase()}</TableCell>
                    <TableCell className="font-medium text-foreground">{a.name}</TableCell>
                    <TableCell className="text-sm">{a.phone || "—"}</TableCell>
                    <TableCell className="text-sm">{a.company || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground capitalize">{a.source || "—"}</TableCell>
                    {isErpAdmin && <TableCell className="text-sm">{getCounselorName(a.assigned_to)}</TableCell>}
                    <TableCell>
                      <Badge className={`${sc.color} text-[10px] border-0`}>{sc.label}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{format(new Date(a.updated_at), "dd MMM yyyy")}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(a)}>Edit</Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
