import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Phone, Mail, Calendar, Clock, TrendingUp, User, Activity, Plus, Search, Upload, FileSpreadsheet, Download, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import * as XLSX from "xlsx";
import { erpStatusLabels as statusLabels, erpStatusColors as statusColors } from "@/utils/leadStatusConstants";

export default function UserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = hasRole("super_admin") || hasRole("super_admin");

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSearch, setBulkSearch] = useState("");
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [excelUploading, setExcelUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedAssignedLeadIds, setSelectedAssignedLeadIds] = useState<string[]>([]);
  const [deletingLeads, setDeletingLeads] = useState(false);

  // Profile + roles
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["user-detail-profile", userId],
    queryFn: async () => {
      const { data: p } = await supabase.from("profiles").select("*").eq("user_id", userId!).maybeSingle();
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId!);
      return { ...p, roles: (roles || []).map((r) => r.role) };
    },
    enabled: !!userId,
  });

  // Leads assigned
  const { data: leads } = useQuery({
    queryKey: ["user-detail-leads", userId],
    queryFn: async () => {
      let all: any[] = [];
      let from = 0;
      while (true) {
        const { data } = await supabase.from("erp_leads").select("*").eq("assigned_to", userId!).order("created_at", { ascending: false }).range(from, from + 999);
        if (!data || data.length === 0) break;
        all = [...all, ...data];
        if (data.length < 1000) break;
        from += 1000;
      }
      return all;
    },
    enabled: !!userId,
  });

  // Call logs
  const { data: callLogs } = useQuery({
    queryKey: ["user-detail-calls", userId],
    queryFn: async () => {
      const { data } = await supabase.from("erp_call_logs").select("*, erp_leads(name)").eq("user_id", userId!).order("created_at", { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!userId,
  });

  // Attendance
  const { data: attendance } = useQuery({
    queryKey: ["user-detail-attendance", userId],
    queryFn: async () => {
      const { data } = await supabase.from("erp_attendance").select("*").eq("user_id", userId!).order("check_in", { ascending: false }).limit(50);
      return data || [];
    },
    enabled: !!userId,
  });

  // Prospects
  const { data: prospects } = useQuery({
    queryKey: ["user-detail-prospects", userId],
    queryFn: async () => {
      const { data } = await supabase.from("prospects").select("*").eq("assigned_to", userId!).order("created_at", { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!userId,
  });

  // All leads for bulk assign (only for admin) - fetch all leads
  const bulkAssignQueryKey = ["bulk-assign-leads", userId, bulkOpen];

  const { data: allLeads = [], refetch: refetchAllLeads } = useQuery({
    queryKey: bulkAssignQueryKey,
    queryFn: async () => {
      let all: any[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data } = await supabase
          .from("erp_leads")
          .select("id, name, phone, email, company, source, status, assigned_to")
          .is("assigned_to", null)
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);
        if (!data || data.length === 0) break;
        all = [...all, ...data];
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return all;
    },
    enabled: bulkOpen && isAdmin,
  });

  useEffect(() => {
    setSelectedLeadIds((prev) => prev.filter((id) => allLeads.some((lead) => lead.id === id)));
  }, [allLeads]);

  const bulkAssignMutation = useMutation({
    mutationFn: async (leadIds: string[]) => {
      const { data: assignedRows, error } = await supabase
        .from("erp_leads")
        .update({ assigned_to: userId!, updated_at: new Date().toISOString() })
        .in("id", leadIds)
        .is("assigned_to", null)
        .select("id");
      if (error) throw error;

      const assignedIds = (assignedRows || []).map((row) => row.id);

      if (assignedIds.length === 0) {
        return { assignedIds, requestedCount: leadIds.length };
      }

      // Log timeline for each
      const timelineEntries = assignedIds.map((lid) => ({
        lead_id: lid,
        user_id: user?.id!,
        action_type: "bulk_assigned",
        new_value: userId!,
        notes: `Bulk assigned by admin to ${profile?.full_name || profile?.email || "counselor"}`,
      }));
      await supabase.from("lead_timeline").insert(timelineEntries);

      // Notify the counselor
      await supabase.from("admin_notifications").insert({
        title: `${assignedIds.length} Leads Assigned`,
        message: `${assignedIds.length} leads have been bulk assigned to you by admin.`,
        type: "assignment",
        module: "lead_assignment",
        user_id: userId!,
      });

      return { assignedIds, requestedCount: leadIds.length };
    },
    onSuccess: async ({ assignedIds, requestedCount }) => {
      queryClient.setQueryData(bulkAssignQueryKey, (prev: any[] = []) =>
        prev.filter((lead) => !assignedIds.includes(lead.id))
      );
      queryClient.invalidateQueries({ queryKey: ["user-detail-leads", userId] });
      queryClient.invalidateQueries({ queryKey: bulkAssignQueryKey });
      setSelectedLeadIds((prev) => prev.filter((id) => !assignedIds.includes(id)));

      if (assignedIds.length > 0) {
        toast({ title: "Leads assigned successfully", description: `${assignedIds.length} unassigned leads moved out of this list.` });
      } else {
        toast({ title: "No leads assigned", description: "These leads were already assigned and were skipped." });
      }

      if (assignedIds.length !== requestedCount) {
        void refetchAllLeads();
      }
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const filteredBulkLeads = allLeads.filter((l) => {
    if (l.assigned_to) return false;
    if (!bulkSearch) return true;
    const s = bulkSearch.toLowerCase();
    return l.name?.toLowerCase().includes(s) || l.phone?.includes(s) || l.email?.toLowerCase().includes(s);
  });

  const toggleLeadSelect = (id: string) => {
    setSelectedLeadIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    const ids = filteredBulkLeads.map((l) => l.id);
    if (ids.every((id) => selectedLeadIds.includes(id))) {
      setSelectedLeadIds((prev) => prev.filter((x) => !ids.includes(x)));
    } else {
      setSelectedLeadIds((prev) => [...new Set([...prev, ...ids])]);
    }
  };

  // Flexible column name detection
  const findColumn = (headers: string[], variations: string[]) => {
    const idx = headers.findIndex((h) => variations.some((v) => h.includes(v)));
    return idx >= 0 ? idx : -1;
  };

  // Excel upload handler for bulk assign - supports ANY Excel format
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelUploading(true);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

      if (rawRows.length < 2) {
        toast({ title: "Empty file", description: "No data found in Excel file", variant: "destructive" });
        return;
      }

      const headers = rawRows[0].map((h: any) => String(h).toLowerCase().trim());

      // Flexible column detection - supports many common variations
      const nameIdx = findColumn(headers, ["name", "student", "full name", "candidate", "applicant", "naam"]);
      const phoneIdx = findColumn(headers, ["phone", "mobile", "contact", "number", "cell", "tel", "whatsapp", "mob"]);
      const emailIdx = findColumn(headers, ["email", "mail", "e-mail"]);
      const courseIdx = findColumn(headers, ["course", "program", "stream", "degree", "subject", "company"]);
      const sourceIdx = findColumn(headers, ["source", "lead source", "channel", "medium", "from", "campaign"]);
      const notesIdx = findColumn(headers, ["note", "remark", "comment", "description", "detail"]);
      const cityIdx = findColumn(headers, ["city", "location", "place", "district", "area"]);
      const collegeIdx = findColumn(headers, ["college", "university", "institute", "institution", "school"]);

      const matchedIds: string[] = [];
      const newLeadsToCreate: any[] = [];
      let matchedCount = 0;

      for (let i = 1; i < rawRows.length; i++) {
        const row = rawRows[i];
        if (!row || row.every((cell: any) => !cell)) continue;

        const name = nameIdx >= 0 ? String(row[nameIdx] || "").trim() : "";
        const phone = phoneIdx >= 0 ? String(row[phoneIdx] || "").trim() : "";
        const email = emailIdx >= 0 ? String(row[emailIdx] || "").trim().toLowerCase() : "";
        const course = courseIdx >= 0 ? String(row[courseIdx] || "").trim() : "";
        const source = sourceIdx >= 0 ? String(row[sourceIdx] || "").trim() : "";
        const notes = notesIdx >= 0 ? String(row[notesIdx] || "").trim() : "";
        const city = cityIdx >= 0 ? String(row[cityIdx] || "").trim() : "";
        const college = collegeIdx >= 0 ? String(row[collegeIdx] || "").trim() : "";

        if (!name && !phone && !email) continue;

        // Try matching with existing leads
        const phoneLast10 = phone.replace(/[^0-9]/g, "").slice(-10);
        const match = allLeads.find((l) => {
          if (phoneLast10.length >= 10 && l.phone && l.phone.replace(/[^0-9]/g, "").slice(-10) === phoneLast10) return true;
          if (email && l.email?.toLowerCase() === email) return true;
          if (name && l.name?.toLowerCase() === name.toLowerCase()) return true;
          return false;
        });

        if (match) {
          if (!match.assigned_to) {
            matchedIds.push(match.id);
          }
          matchedCount++;
        } else {
          // Create as new lead and assign to this counselor
          const noteParts: string[] = [];
          if (college) noteParts.push(`College: ${college}`);
          if (notes) noteParts.push(notes);
          newLeadsToCreate.push({
            name: name || `Lead from Row ${i + 1}`,
            phone: phone || null,
            email: email || null,
            company: course || null,
            source: source || "excel_import",
            notes: noteParts.length > 0 ? noteParts.join(" | ") : null,
            status: "new" as const,
            assigned_to: userId!,
            created_by: user?.id!,
          });
        }
      }

      // Create new leads in batches
      let createdCount = 0;
      if (newLeadsToCreate.length > 0) {
        const batchSize = 100;
        for (let i = 0; i < newLeadsToCreate.length; i += batchSize) {
          const batch = newLeadsToCreate.slice(i, i + batchSize);
          const { data: inserted, error } = await supabase.from("erp_leads").insert(batch).select("id");
          if (!error && inserted) {
            createdCount += inserted.length;
          }
        }
      }

      const uniqueIds = [...new Set(matchedIds)];
      setSelectedLeadIds((prev) => [...new Set([...prev, ...uniqueIds])]);

      const msgParts: string[] = [];
      if (matchedCount > 0) msgParts.push(`${matchedCount} existing unassigned leads matched`);
      if (createdCount > 0) msgParts.push(`${createdCount} new leads created and assigned`);
      if (uniqueIds.length > 0) msgParts.push(`${uniqueIds.length} leads ready for assignment`);

      toast({ title: "Excel Processed ✅", description: msgParts.join(" • ") });

      // Refresh leads list after creating new ones
      if (createdCount > 0) {
        queryClient.invalidateQueries({ queryKey: bulkAssignQueryKey });
        queryClient.invalidateQueries({ queryKey: ["user-detail-leads", userId] });
      }
    } catch (err: any) {
      toast({ title: "Excel Error", description: err.message || "Failed to parse file", variant: "destructive" });
    } finally {
      setExcelUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Download sample template
  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ["Name", "Phone", "Email", "Course", "College", "City", "Source", "Notes"],
      ["John Doe", "9876543210", "john@example.com", "MBA", "IIM Bangalore", "Bangalore", "Website", "Interested in finance"],
      ["Jane Smith", "8765432109", "jane@example.com", "BCA", "DU", "Delhi", "WhatsApp", ""],
    ]);
    ws["!cols"] = [{ wch: 20 }, { wch: 15 }, { wch: 25 }, { wch: 15 }, { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 25 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leads");
    XLSX.writeFile(wb, "bulk_assign_template.xlsx");
  };

  if (profileLoading) return <div className="p-8 text-center text-muted-foreground">Loading...</div>;

  const initials = (profile?.full_name || profile?.email || "U").slice(0, 2).toUpperCase();

  // Stats
  const totalLeads = leads?.length || 0;
  const convertedLeads = leads?.filter((l) => l.status === "converted").length || 0;
  const interestedLeads = leads?.filter((l) => l.status === "interested").length || 0;
  const totalCalls = callLogs?.length || 0;
  const connectedCalls = callLogs?.filter((c) => c.outcome === "answered").length || 0;
  const conversionRate = totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : "0";

  const stats = [
    { label: "Total Leads", value: totalLeads, icon: User },
    { label: "Interested", value: interestedLeads, icon: TrendingUp },
    { label: "Converted", value: convertedLeads, icon: Activity },
    { label: "Total Calls", value: totalCalls, icon: Phone },
    { label: "Connected", value: connectedCalls, icon: Phone },
    { label: "Conversion %", value: `${conversionRate}%`, icon: TrendingUp },
  ];

  const statusColor = (status: string) => {
    const map: Record<string, string> = {
      new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
      contacted: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
      interested: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
      follow_up: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
      converted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
      not_interested: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    };
    return map[status] || "bg-muted text-muted-foreground";
  };

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-2">
        <ArrowLeft className="h-4 w-4" /> Back
      </Button>

      {/* Profile header */}
      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center gap-5">
          <Avatar className="h-20 w-20">
            <AvatarFallback className="bg-accent text-accent-foreground text-2xl">{initials}</AvatarFallback>
          </Avatar>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">{profile?.full_name || profile?.display_name || "—"}</h1>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              {profile?.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {profile.email}</span>}
              {profile?.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {profile.phone}</span>}
              <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Joined {profile?.created_at ? format(new Date(profile.created_at), "dd MMM yyyy") : "—"}</span>
            </div>
            <div className="flex gap-1.5 mt-1">
              {profile?.roles?.map((r: string) => (
                <Badge key={r} variant="secondary" className="text-xs capitalize">{r.replace("_", " ")}</Badge>
              ))}
              <Badge className={profile?.is_active !== false ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"}>
                {profile?.is_active !== false ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
        </div>
      </Card>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 border-0 shadow-sm text-center">
            <s.icon className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Tabs for detailed data */}
      <Tabs defaultValue="leads" className="space-y-4">
        <TabsList>
          <TabsTrigger value="leads">Leads ({totalLeads})</TabsTrigger>
          <TabsTrigger value="calls">Call Logs ({totalCalls})</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({attendance?.length || 0})</TabsTrigger>
          <TabsTrigger value="prospects">Prospects ({prospects?.length || 0})</TabsTrigger>
        </TabsList>

        {/* Leads Tab */}
        <TabsContent value="leads">
          {isAdmin && (
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{selectedAssignedLeadIds.length} selected</span>
                <Button
                  variant="link"
                  size="sm"
                  className="text-xs px-1"
                  onClick={() => {
                    if (leads && selectedAssignedLeadIds.length === leads.length) {
                      setSelectedAssignedLeadIds([]);
                    } else {
                      setSelectedAssignedLeadIds(leads?.map(l => l.id) || []);
                    }
                  }}
                >
                  {leads && selectedAssignedLeadIds.length === leads.length ? "Deselect All" : "Select All"}
                </Button>
                {selectedAssignedLeadIds.length > 0 && (
                  <Button size="sm" variant="destructive" disabled={deletingLeads} onClick={async () => {
                    if (!confirm(`Are you sure you want to delete ${selectedAssignedLeadIds.length} lead(s)?`)) return;
                    setDeletingLeads(true);
                    try {
                      const batchSize = 50;
                      for (let i = 0; i < selectedAssignedLeadIds.length; i += batchSize) {
                        const batch = selectedAssignedLeadIds.slice(i, i + batchSize);
                        await supabase.from("erp_leads").delete().in("id", batch);
                      }
                      toast({ title: "Deleted", description: `${selectedAssignedLeadIds.length} lead(s) deleted successfully.` });
                      setSelectedAssignedLeadIds([]);
                      queryClient.invalidateQueries({ queryKey: ["user-detail-leads", userId] });
                    } catch (e: any) {
                      toast({ title: "Error", description: e.message, variant: "destructive" });
                    } finally {
                      setDeletingLeads(false);
                    }
                  }}>
                    <Trash2 className="h-4 w-4 mr-1" /> Delete ({selectedAssignedLeadIds.length})
                  </Button>
                )}
              </div>
              <Button size="sm" onClick={() => { setBulkOpen(true); setSelectedLeadIds([]); setBulkSearch(""); }}>
                <Plus className="h-4 w-4 mr-1" /> Bulk Assign Leads
              </Button>
            </div>
          )}
          <Card className="border-0 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  {isAdmin && (
                    <TableHead className="w-10">
                      <Checkbox
                        checked={leads && leads.length > 0 && selectedAssignedLeadIds.length === leads.length}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedAssignedLeadIds(leads?.map(l => l.id) || []);
                          } else {
                            setSelectedAssignedLeadIds([]);
                          }
                        }}
                      />
                    </TableHead>
                  )}
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Follow-up</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads?.length === 0 ? (
                  <TableRow><TableCell colSpan={isAdmin ? 8 : 7} className="text-center py-8 text-muted-foreground">No leads assigned</TableCell></TableRow>
                ) : (
                  leads?.map((l) => (
                    <TableRow key={l.id}>
                      {isAdmin && (
                        <TableCell>
                          <Checkbox
                            checked={selectedAssignedLeadIds.includes(l.id)}
                            onCheckedChange={(checked) => {
                              setSelectedAssignedLeadIds(prev =>
                                checked ? [...prev, l.id] : prev.filter(id => id !== l.id)
                              );
                            }}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-medium">
                        <button onClick={() => navigate(`/secure-admin/lead-capture/${l.id}`)} className="text-primary hover:underline text-left font-medium">{l.name}</button>
                      </TableCell>
                      <TableCell className="text-sm">{l.phone || "—"}</TableCell>
                      <TableCell className="text-sm">{l.email || "—"}</TableCell>
                      <TableCell className="text-sm">{l.source || "—"}</TableCell>
                      <TableCell><Badge variant="secondary" className={`text-[10px] whitespace-nowrap ${statusColors[l.status] || ""}`}>{statusLabels[l.status] || l.status}</Badge></TableCell>
                      <TableCell className="text-sm">{l.next_follow_up_at ? format(new Date(l.next_follow_up_at), "dd MMM") : "—"}</TableCell>
                      <TableCell className="text-sm">{format(new Date(l.created_at), "dd MMM yyyy")}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Calls Tab */}
        <TabsContent value="calls">
          <Card className="border-0 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead</TableHead>
                  <TableHead>Outcome</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {callLogs?.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No call logs</TableCell></TableRow>
                ) : (
                  callLogs?.map((c: any) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.erp_leads?.name || "—"}</TableCell>
                      <TableCell><Badge variant="outline" className="capitalize text-xs">{c.outcome}</Badge></TableCell>
                      <TableCell className="text-sm">{c.duration_minutes || 0}m {c.duration_seconds || 0}s</TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate">{c.notes || "—"}</TableCell>
                      <TableCell className="text-sm">{format(new Date(c.created_at), "dd MMM yyyy HH:mm")}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance">
          <Card className="border-0 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance?.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No attendance records</TableCell></TableRow>
                ) : (
                  attendance?.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{format(new Date(a.check_in), "dd MMM yyyy")}</TableCell>
                      <TableCell className="text-sm flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(a.check_in), "HH:mm")}</TableCell>
                      <TableCell className="text-sm">{a.check_out ? format(new Date(a.check_out), "HH:mm") : "—"}</TableCell>
                      <TableCell><Badge variant="outline" className="capitalize text-xs">{a.status}</Badge></TableCell>
                      <TableCell className="text-sm">{a.notes || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Prospects Tab */}
        <TabsContent value="prospects">
          <Card className="border-0 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Calls</TableHead>
                  <TableHead>AI Score</TableHead>
                  <TableHead>Promoted</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prospects?.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No prospects</TableCell></TableRow>
                ) : (
                  prospects?.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-sm">{p.phone || "—"}</TableCell>
                      <TableCell className="text-sm">{p.source || "—"}</TableCell>
                      <TableCell className="text-sm">{p.call_count || 0}</TableCell>
                      <TableCell className="text-sm">{p.ai_score || 0}</TableCell>
                      <TableCell>{p.is_promoted ? <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Yes</Badge> : "No"}</TableCell>
                      <TableCell className="text-sm">{format(new Date(p.created_at), "dd MMM yyyy")}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bulk Assign Dialog */}
      <Dialog open={bulkOpen} onOpenChange={(open) => {
        setBulkOpen(open);
        if (!open) {
          queryClient.invalidateQueries({ queryKey: ["user-detail-leads", userId] });
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Bulk Assign Leads to {profile?.full_name || profile?.email}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 flex flex-col space-y-3 overflow-hidden min-h-0">
            {/* Excel Upload Section */}
            <div className="flex flex-wrap items-center gap-2 p-3 bg-muted/50 rounded-lg border border-dashed shrink-0">
              <FileSpreadsheet className="h-5 w-5 text-green-600 shrink-0" />
              <div className="flex-1 min-w-0 text-sm">
                <p className="font-medium">Upload any Excel to auto-assign leads</p>
                <p className="text-muted-foreground text-xs">Matches existing leads by Name/Phone/Email. Unmatched rows are created as new leads & assigned automatically.</p>
              </div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleExcelUpload} />
              <div className="flex gap-1 shrink-0">
                <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-1 text-xs">
                  <Download className="h-3 w-3" /> Template
                </Button>
                <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()} disabled={excelUploading} className="gap-1 text-xs">
                  <Upload className="h-3 w-3" /> {excelUploading ? "Processing..." : "Upload"}
                </Button>
              </div>
            </div>

            <div className="relative shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search leads by name, phone, email..." className="pl-9" value={bulkSearch} onChange={(e) => setBulkSearch(e.target.value)} />
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground shrink-0">
              <span>{selectedLeadIds.length} selected</span>
              <Button variant="ghost" size="sm" onClick={toggleSelectAll}>
                {filteredBulkLeads.every((l) => selectedLeadIds.includes(l.id)) ? "Deselect All" : "Select All"}
              </Button>
            </div>
            <ScrollArea className="h-[350px] border rounded-md">
              <Table className="table-fixed w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead className="w-[30%]">Name</TableHead>
                    <TableHead className="w-[20%]">Phone</TableHead>
                    <TableHead className="w-[18%]">Course</TableHead>
                    <TableHead className="w-[22%]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBulkLeads.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No leads found</TableCell></TableRow>
                  ) : (
                    filteredBulkLeads.map((l) => {
                      return (
                        <TableRow key={l.id} className="cursor-pointer hover:bg-muted/50" onClick={() => toggleLeadSelect(l.id)}>
                          <TableCell>
                            <Checkbox checked={selectedLeadIds.includes(l.id)} onCheckedChange={() => toggleLeadSelect(l.id)} />
                          </TableCell>
                          <TableCell className="font-medium truncate">{l.name}</TableCell>
                          <TableCell className="text-sm">{l.phone || "—"}</TableCell>
                          <TableCell className="text-sm truncate">{l.company || "—"}</TableCell>
                          <TableCell><Badge variant="secondary" className={`text-[10px] whitespace-nowrap overflow-hidden text-ellipsis max-w-full inline-block ${statusColors[l.status] || ""}`}>{statusLabels[l.status] || l.status}</Badge></TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t shrink-0">
            <Button variant="outline" onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button disabled={selectedLeadIds.length === 0 || bulkAssignMutation.isPending} onClick={() => bulkAssignMutation.mutate(selectedLeadIds)}>
              {bulkAssignMutation.isPending ? "Assigning..." : `Assign ${selectedLeadIds.length} Leads`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
