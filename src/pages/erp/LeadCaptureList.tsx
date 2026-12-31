import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Search, ChevronLeft, ChevronRight, Filter, UserPlus, Download,
  Eye, Phone, Trash2, ArrowUpDown, MessageSquare, FileText
} from "lucide-react";
import { ExcelImportExport } from "@/components/excel/ExcelImportExport";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Link, useNavigate } from "react-router-dom";

import { erpStatusLabels as statusLabels, erpStatusColors as statusColors } from "@/utils/leadStatusConstants";

const leadSources = [
  { value: "website", label: "Website" },
  { value: "facebook", label: "Facebook Ads" },
  { value: "instagram", label: "Instagram Ads" },
  { value: "google", label: "Google Ads" },
  { value: "referral", label: "Referral" },
  { value: "walkin", label: "Walk-in" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "manual", label: "Manual Entry" },
];

const segregationSources = [
  { value: "website", label: "Website" },
  { value: "manual", label: "Manual Entry" },
  { value: "bulk_upload", label: "Bulk Upload" },
];

const courseOptions = [
  "MBA", "BBA", "BCA", "MCA", "Data Science", "Digital Marketing",
  "B.Tech", "M.Tech", "B.Com", "M.Com", "BA", "MA", "B.Sc", "M.Sc",
  "LLB", "LLM", "MBBS", "BDS", "B.Pharm", "PGDM", "PhD",
];

const PAGE_SIZE = 50;

export default function LeadCaptureList() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [leadSourceFilter, setLeadSourceFilter] = useState("all");
  const [uploadBatchFilter, setUploadBatchFilter] = useState("all");
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ["lead-capture-list", search, statusFilter, sourceFilter, courseFilter, leadSourceFilter, uploadBatchFilter, page, user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (!isErpAdmin) query = query.eq("assigned_to", user?.id || "");
      if (search) query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%`);
      if (statusFilter !== "all") query = query.eq("status", statusFilter as any);
      if (sourceFilter !== "all") query = query.eq("source", sourceFilter);
      if (courseFilter !== "all") query = query.eq("company", courseFilter);
      if (leadSourceFilter !== "all") query = query.eq("lead_source", leadSourceFilter);
      if (uploadBatchFilter !== "all") query = query.eq("upload_batch_name", uploadBatchFilter);

      const { data, count, error } = await query;
      if (error) throw error;
      return { leads: data || [], total: count || 0 };
    },
  });

  // Get total count for lead ID generation
  const { data: totalCount } = useQuery({
    queryKey: ["lead-total-count"],
    queryFn: async () => {
      const { count } = await supabase.from("erp_leads").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: teamMembers } = useQuery({
    queryKey: ["team-members-list"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: string }) => {
      await supabase.from("erp_leads").update({
        status: newStatus as any,
        last_activity_at: new Date().toISOString(),
      }).eq("id", id);
      await supabase.from("lead_timeline").insert({
        lead_id: id,
        user_id: user?.id!,
        action_type: "status_changed",
        new_value: newStatus,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-capture-list"] });
      toast({ title: "Status updated" });
    },
  });

  const assignLead = useMutation({
    mutationFn: async ({ leadId, counselorId }: { leadId: string; counselorId: string }) => {
      const assignTo = counselorId === "unassigned" ? null : counselorId;
      const { error } = await supabase.from("erp_leads").update({
        assigned_to: assignTo,
        updated_at: new Date().toISOString(),
      }).eq("id", leadId);
      if (error) throw error;
      await supabase.from("lead_timeline").insert({
        lead_id: leadId,
        user_id: user?.id!,
        action_type: "reassigned",
        new_value: assignTo || "unassigned",
        notes: `Manually assigned by admin`,
      });
      if (assignTo) {
        await supabase.from("admin_notifications").insert({
          title: "New Lead Assigned",
          message: "A lead has been assigned to you by admin.",
          type: "assignment",
          module: "lead_assignment",
          record_id: leadId,
          user_id: assignTo,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-capture-list"] });
      toast({ title: "Lead assigned ✅" });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteLead = async (id: string, name: string) => {
    if (!confirm(`Delete lead "${name}"?`)) return;
    const { error } = await supabase.from("erp_leads").delete().eq("id", id);
    if (!error) {
      toast({ title: "Lead deleted" });
      queryClient.invalidateQueries({ queryKey: ["lead-capture-list"] });
    }
  };

  const getCounselorName = (userId: string | null) => {
    if (!userId) return "Unassigned";
    const m = teamMembers?.find(m => m.user_id === userId);
    return m?.full_name || m?.email?.split("@")[0] || "—";
  };

  const getLeadId = (idx: number) => {
    const baseNumber = 1001 + (page * PAGE_SIZE) + idx;
    return `AV${baseNumber}`;
  };

  const getCollege = (notes: string | null) => {
    if (!notes) return "—";
    const match = notes.match(/College:\s*(.+?)(?:\s*\||$)/);
    return match ? match[1].trim() : "—";
  };

  const getLastNote = (notes: string | null) => {
    if (!notes) return "—";
    // Remove College: prefix part to show actual counselor notes
    const cleaned = notes.replace(/College:\s*.+?(?:\s*\||$)/, "").trim();
    if (!cleaned) return "—";
    return cleaned.length > 50 ? cleaned.slice(0, 50) + "…" : cleaned;
  };

  const totalPages = Math.ceil((data?.total || 0) / PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">All Leads</h1>
          <p className="text-sm text-muted-foreground">{data?.total || 0} total leads captured</p>
        </div>
        <div className="flex items-center gap-2">
          <ExcelImportExport
            tableType="erp_leads"
            userId={user?.id}
            existingData={data?.leads}
            onImportComplete={() => queryClient.invalidateQueries({ queryKey: ["lead-capture-list"] })}
            label="Leads"
          />
          <Link to="/erp/lead-capture/add">
            <Button size="sm">
              <UserPlus className="h-4 w-4 mr-1" /> Add New Lead
            </Button>
          </Link>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {Object.entries(statusLabels).map(([key, label]) => {
          const count = data?.leads.filter(l => l.status === key).length || 0;
          return (
            <Card
              key={key}
              className={`cursor-pointer hover:border-primary transition-colors ${statusFilter === key ? "border-primary ring-1 ring-primary" : ""}`}
              onClick={() => { setStatusFilter(statusFilter === key ? "all" : key); setPage(0); }}
            >
              <div className="p-3 text-center">
                <Badge className={`${statusColors[key]} text-[10px] border-0 mb-1`}>{label}</Badge>
                <p className="text-lg font-bold text-foreground">{count}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, mobile, city..."
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          />
        </div>
        <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); setPage(0); }}>
          <SelectTrigger className="w-[150px]">
            <Filter className="h-3 w-3 mr-1" /><SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {leadSources.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={courseFilter} onValueChange={(v) => { setCourseFilter(v); setPage(0); }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Course" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Courses</SelectItem>
            {courseOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(statusLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={leadSourceFilter} onValueChange={(v) => { setLeadSourceFilter(v); setPage(0); }}>
          <SelectTrigger className="w-[150px]">
            <FileText className="h-3 w-3 mr-1" /><SelectValue placeholder="Lead Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Lead Sources</SelectItem>
            {segregationSources.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {isErpAdmin && (
          <>
            <Select value={uploadBatchFilter} onValueChange={(v) => { setUploadBatchFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Upload Batch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Batches</SelectItem>
                {/* Upload batches would be populated dynamically from data */}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {/* Leads Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="max-h-[600px] overflow-auto">
          <Table className="min-w-[1800px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Lead ID</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Lead Source</TableHead>
                <TableHead>Upload Batch</TableHead>
                <TableHead>Uploaded By</TableHead>
                <TableHead>Upload Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                {isErpAdmin && <TableHead>Latest Note</TableHead>}
                {isErpAdmin && <TableHead>Counselor</TableHead>}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={isErpAdmin ? 16 : 13} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : data?.leads.length === 0 ? (
                <TableRow><TableCell colSpan={isErpAdmin ? 16 : 13} className="text-center py-8 text-muted-foreground">No leads found</TableCell></TableRow>
              ) : (
                data?.leads.map((lead, idx) => (
                  <TableRow
                    key={lead.id}
                    className="hover:bg-muted/50 cursor-pointer"
                    onClick={() => navigate(`/erp/lead-capture/${lead.id}`)}
                  >
                    <TableCell className="text-xs font-mono font-medium text-primary">{getLeadId(idx)}</TableCell>
                    <TableCell className="font-medium text-foreground">{lead.name}</TableCell>
                    <TableCell>
                      <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline" onClick={e => e.stopPropagation()}>
                        {lead.phone || "—"}
                      </a>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{lead.email || "—"}</TableCell>
                    <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{getCollege(lead.notes)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground capitalize">
                      {leadSources.find(s => s.value === lead.source)?.label || lead.source || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {segregationSources.find(s => s.value === lead.lead_source)?.label || lead.lead_source || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.upload_batch_name || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.uploaded_by || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.upload_date ? format(new Date(lead.upload_date), "dd MMM yyyy") : "—"}
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Select value={lead.status} onValueChange={(v) => updateStatus.mutate({ id: lead.id, newStatus: v })}>
                        <SelectTrigger className="h-8 text-xs w-[180px]">
                          <span className={`${statusColors[lead.status]} text-[10px] px-2 py-0.5 rounded-full truncate max-w-[150px] inline-block`}>
                            {statusLabels[lead.status] || lead.status}
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(statusLabels).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(lead.created_at), "dd MMM yyyy")}
                    </TableCell>
                    {isErpAdmin && (
                      <TableCell className="text-xs text-muted-foreground max-w-[180px]">
                        <div className="flex items-start gap-1">
                          {getLastNote(lead.notes) !== "—" && <MessageSquare className="h-3 w-3 text-primary mt-0.5 shrink-0" />}
                          <span className="truncate">{getLastNote(lead.notes)}</span>
                        </div>
                      </TableCell>
                    )}
                    {isErpAdmin && (
                      <TableCell onClick={e => e.stopPropagation()}>
                        <Select
                          value={lead.assigned_to || "unassigned"}
                          onValueChange={(v) => assignLead.mutate({ leadId: lead.id, counselorId: v })}
                        >
                          <SelectTrigger className="h-7 text-xs w-[140px]">
                            <SelectValue>{getCounselorName(lead.assigned_to)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassigned">Unassigned</SelectItem>
                            {teamMembers?.map(m => (
                              <SelectItem key={m.user_id} value={m.user_id}>
                                {m.full_name || m.email?.split("@")[0] || "Unknown"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    )}
                    <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/erp/lead-capture/${lead.id}`)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
                          <a href={`tel:${lead.phone}`}><Phone className="h-3.5 w-3.5" /></a>
                        </Button>
                        {isErpAdmin && (
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteLead(lead.id, lead.name)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
