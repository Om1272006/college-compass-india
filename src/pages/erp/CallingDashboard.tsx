import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Plus, Search, Phone, ChevronLeft, ChevronRight, MessageSquare, AlertTriangle, Filter, CalendarIcon } from "lucide-react";
import { ExcelImportExport } from "@/components/excel/ExcelImportExport";
import { useToast } from "@/hooks/use-toast";
import { format, isToday, isBefore, startOfDay } from "date-fns";

import { erpStatusLabels as statusLabels, erpStatusColors as statusColors } from "@/utils/leadStatusConstants";

const leadSources = [
  { value: "website", label: "Website Form" },
  { value: "facebook", label: "Facebook Ads" },
  { value: "instagram", label: "Instagram Ads" },
  { value: "google", label: "Google Ads" },
  { value: "referral", label: "College Referral" },
  { value: "walkin", label: "Walk-in" },
  { value: "whatsapp", label: "WhatsApp Inquiry" },
];

const courseOptions = [
  "MBA", "BBA", "B.Tech", "M.Tech", "BCA", "MCA", "B.Com", "M.Com",
  "BA", "MA", "B.Sc", "M.Sc", "LLB", "LLM", "MBBS", "BDS", "B.Pharm",
  "M.Pharm", "BPT", "MPT", "B.Ed", "M.Ed", "BHM", "PGDM", "PhD",
];

const PAGE_SIZE = 1000;

function calculateLeadScore(lead: any): number {
  let score = 0;
  if (lead.call_count > 0) score += Math.min(lead.call_count * 10, 30);
  if (lead.status === "interested") score += 30;
  else if (lead.status === "contacted") score += 15;
  else if (lead.status === "follow_up") score += 20;
  else if (lead.status === "converted") score += 50;
  if (lead.notes) score += 5;
  if (lead.last_call_at) {
    const daysSinceCall = Math.floor((Date.now() - new Date(lead.last_call_at).getTime()) / 86400000);
    if (daysSinceCall <= 1) score += 15;
    else if (daysSinceCall <= 3) score += 10;
    else if (daysSinceCall <= 7) score += 5;
  }
  return Math.min(score, 100);
}

// Check if a follow-up date is today
function isFollowUpToday(dateStr: string | null): boolean {
  if (!dateStr) return false;
  return isToday(new Date(dateStr));
}

// Check if a follow-up date is overdue (before today)
function isFollowUpOverdue(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const d = startOfDay(new Date(dateStr));
  return isBefore(d, startOfDay(new Date()));
}

function normalizeLeadStatus(status: string | null | undefined): string {
  if (!status) return "new";

  const normalized = status.toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  if (normalized === "new_lead") return "new";
  return normalized;
}

export default function CallingDashboard() {
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [followUpFilter, setFollowUpFilter] = useState("all"); // all, today, overdue, upcoming
  const [page, setPage] = useState(0);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [callForm, setCallForm] = useState({
    duration_min: "0", duration_sec: "0", outcome: "answered" as string, notes: "", new_status: "", next_follow_up: "", follow_up_note: "",
  });

  const [noteText, setNoteText] = useState("");

  const [leadForm, setLeadForm] = useState({
    name: "", phone: "", email: "", company: "", source: "", notes: "",
    status: "new", follow_up_date: "", assigned_to: "",
  });

  // Follow-up date picker for inline update
  const [followUpLeadId, setFollowUpLeadId] = useState<string | null>(null);
  const [followUpDate, setFollowUpDate] = useState<Date | undefined>(undefined);
  const statusCountsQueryKey = ["all-leads-status-counts", user?.id];

  // Fetch team members for assignment
  const { data: teamMembers } = useQuery({
    queryKey: ["team-members-calling"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  const { data: leadCountsByUser } = useQuery({
    queryKey: ["lead-counts-by-user"],
    queryFn: async () => {
      let all: { assigned_to: string | null }[] = [];
      let from = 0;
      while (true) {
        const { data } = await supabase.from("erp_leads").select("assigned_to").range(from, from + 999);
        if (!data || data.length === 0) break;
        all = [...all, ...data];
        if (data.length < 1000) break;
        from += 1000;
      }
      const counts: Record<string, number> = {};
      all.forEach(l => {
        if (l.assigned_to) counts[l.assigned_to] = (counts[l.assigned_to] || 0) + 1;
      });
      return counts;
    },
    enabled: isErpAdmin,
  });

  // Fetch ALL leads for accurate status counts (not limited by pagination)
  const { data: allLeadsForCounts } = useQuery({
    queryKey: statusCountsQueryKey,
    queryFn: async () => {
      let all: { status: string; assigned_to: string | null; follow_up_date: string | null; next_follow_up_at: string | null }[] = [];
      let from = 0;
      while (true) {
        let query = supabase.from("erp_leads").select("status, assigned_to, follow_up_date, next_follow_up_at").range(from, from + 999);
        if (!isErpAdmin) {
          query = query.eq("assigned_to", user?.id || "");
        }
        const { data } = await query;
        if (!data || data.length === 0) break;
        all = [...all, ...data];
        if (data.length < 1000) break;
        from += 1000;
      }
      return all;
    },
  });

  const getAutoAssignee = () => {
    if (!teamMembers || teamMembers.length === 0) return user?.id;
    let minCount = Infinity;
    let assignee = teamMembers[0].user_id;
    teamMembers.forEach(m => {
      const count = leadCountsByUser?.[m.user_id] || 0;
      if (count < minCount) {
        minCount = count;
        assignee = m.user_id;
      }
    });
    return assignee;
  };

  // Fetch leads
  const { data, isLoading } = useQuery({
    queryKey: ["counselor-leads", search, statusFilter, courseFilter, page, user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }
      if (search) {
        query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%`);
      }
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter as any);
      }
      if (courseFilter !== "all") {
        query = query.eq("company", courseFilter);
      }

      const { data, count, error } = await query;
      if (error) throw error;
      return { leads: data || [], total: count || 0 };
    },
  });

  // Apply client-side follow-up filter
  const filteredLeads = useMemo(() => {
    if (!data?.leads) return [];
    if (followUpFilter === "all") return data.leads;
    return data.leads.filter(lead => {
      const fDate = lead.follow_up_date || lead.next_follow_up_at;
      if (followUpFilter === "today") return isFollowUpToday(fDate);
      if (followUpFilter === "overdue") return isFollowUpOverdue(fDate);
      if (followUpFilter === "upcoming") return fDate && !isFollowUpOverdue(fDate) && !isFollowUpToday(fDate);
      return true;
    });
  }, [data?.leads, followUpFilter]);

  // Call history
  const { data: callHistory } = useQuery({
    queryKey: ["lead-call-history", selectedLead?.id],
    queryFn: async () => {
      if (!selectedLead) return [];
      const { data } = await supabase
        .from("erp_call_logs")
        .select("*")
        .eq("lead_id", selectedLead.id)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!selectedLead,
  });

  // Timeline
  const { data: timeline } = useQuery({
    queryKey: ["lead-timeline", selectedLead?.id],
    queryFn: async () => {
      if (!selectedLead) return [];
      const { data } = await supabase
        .from("lead_timeline")
        .select("*")
        .eq("lead_id", selectedLead.id)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!selectedLead,
  });

  const checkDuplicate = async (phone: string, email: string) => {
    if (!phone && !email) return null;
    let query = supabase.from("erp_leads").select("id, name, phone, email");
    if (phone && email) {
      query = query.or(`phone.eq.${phone},email.eq.${email}`);
    } else if (phone) {
      query = query.eq("phone", phone);
    } else {
      query = query.eq("email", email);
    }
    const { data } = await query;
    return data && data.length > 0 ? data[0] : null;
  };

  // Log call — also updates last_call_at and next follow-up automatically
  const logCall = useMutation({
    mutationFn: async () => {
      if (!selectedLead) return;
      await supabase.from("erp_call_logs").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        duration_minutes: parseInt(callForm.duration_min) || 0,
        duration_seconds: parseInt(callForm.duration_sec) || 0,
        outcome: callForm.outcome as any,
        notes: callForm.notes || null,
      });
      const updates: any = {
        call_count: (selectedLead.call_count || 0) + 1,
        last_call_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      };
      if (callForm.new_status) updates.status = callForm.new_status;
      if (callForm.next_follow_up) {
        updates.next_follow_up_at = new Date(callForm.next_follow_up).toISOString();
        updates.follow_up_date = new Date(callForm.next_follow_up).toISOString();
      }
      if (callForm.follow_up_note) {
        updates.notes = callForm.follow_up_note;
      }
      await supabase.from("erp_leads").update(updates).eq("id", selectedLead.id);
      // Timeline: call logged
      await supabase.from("lead_timeline").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        action_type: "call_logged",
        new_value: callForm.outcome,
        notes: callForm.notes || `Call: ${callForm.outcome}`,
      });
      // Timeline: follow-up set
      if (callForm.next_follow_up) {
        await supabase.from("lead_timeline").insert({
          lead_id: selectedLead.id,
          user_id: user?.id!,
          action_type: "follow_up_set",
          new_value: callForm.next_follow_up,
          notes: callForm.follow_up_note || `Follow-up set for ${format(new Date(callForm.next_follow_up), "dd MMM yyyy")}`,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: statusCountsQueryKey });
      queryClient.invalidateQueries({ queryKey: ["lead-call-history"] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline"] });
      setCallDialogOpen(false);
      setCallForm({ duration_min: "0", duration_sec: "0", outcome: "answered", notes: "", new_status: "", next_follow_up: "", follow_up_note: "" });
      toast({ title: "Call logged successfully" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const saveNote = useMutation({
    mutationFn: async () => {
      if (!selectedLead) return;
      await supabase.from("erp_leads").update({
        notes: noteText,
        last_note_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      }).eq("id", selectedLead.id);
      await supabase.from("lead_timeline").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        action_type: "note_added",
        notes: noteText,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline"] });
      setNoteDialogOpen(false);
      toast({ title: "Note saved" });
    },
  });

  // Update status — auto-updates last_call_at when status changes
  const updateStatus = useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: string }) => {
      await supabase.from("erp_leads").update({
        status: newStatus as any,
        last_call_at: new Date().toISOString(),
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
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: statusCountsQueryKey });
      toast({ title: "Status updated" });
    },
  });

  // Update follow-up date
  const updateFollowUp = useMutation({
    mutationFn: async ({ id, date }: { id: string; date: string }) => {
      await supabase.from("erp_leads").update({
        next_follow_up_at: date,
        follow_up_date: date,
        last_activity_at: new Date().toISOString(),
      }).eq("id", id);
      await supabase.from("lead_timeline").insert({
        lead_id: id,
        user_id: user?.id!,
        action_type: "follow_up_set",
        new_value: date,
        notes: `Follow-up set for ${format(new Date(date), "dd MMM yyyy")}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: statusCountsQueryKey });
      setFollowUpLeadId(null);
      toast({ title: "Follow-up date updated" });
    },
  });

  // Add new lead
  const addLead = useMutation({
    mutationFn: async () => {
      const dup = await checkDuplicate(leadForm.phone, leadForm.email);
      if (dup) {
        throw new Error(`Duplicate detected: "${dup.name}" already exists with same ${dup.phone === leadForm.phone ? "phone" : "email"}`);
      }
      const assignedTo = isErpAdmin
        ? (leadForm.assigned_to || getAutoAssignee())
        : user?.id;

      const { data: inserted, error } = await supabase.from("erp_leads").insert({
        name: leadForm.name,
        phone: leadForm.phone || null,
        email: leadForm.email || null,
        company: leadForm.company || null,
        source: leadForm.source || null,
        notes: leadForm.notes || null,
        status: leadForm.status as any,
        follow_up_date: leadForm.follow_up_date || null,
        assigned_to: assignedTo,
        created_by: user?.id,
      }).select("id").single();
      if (error) throw error;

      await supabase.from("lead_timeline").insert({
        lead_id: inserted.id,
        user_id: user?.id!,
        action_type: "lead_created",
        notes: `Lead created from ${leadForm.source || "manual entry"}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: statusCountsQueryKey });
      queryClient.invalidateQueries({ queryKey: ["lead-counts-by-user"] });
      setAddLeadOpen(false);
      setLeadForm({ name: "", phone: "", email: "", company: "", source: "", notes: "", status: "new", follow_up_date: "", assigned_to: "" });
      setDuplicateWarning(null);
      toast({ title: "Lead added successfully" });
    },
    onError: (err: any) => {
      if (err.message.includes("Duplicate")) {
        setDuplicateWarning(err.message);
      } else {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    },
  });

  const totalPages = Math.ceil((data?.total || 0) / PAGE_SIZE);
  const getLeadCode = (index: number) => `AV${String(page * PAGE_SIZE + index + 1).padStart(4, "0")}`;

  const getCounselorName = (userId: string | null) => {
    if (!userId) return "Unassigned";
    const m = teamMembers?.find(m => m.user_id === userId);
    return m?.full_name || m?.email?.split("@")[0] || "—";
  };

  const handlePhoneBlur = async () => {
    if (leadForm.phone.length >= 10) {
      const dup = await checkDuplicate(leadForm.phone, "");
      if (dup) setDuplicateWarning(`⚠️ Phone "${leadForm.phone}" already exists for "${dup.name}"`);
      else setDuplicateWarning(null);
    }
  };

  const selectClassName = "flex h-7 w-full items-center rounded-md border border-input bg-background px-2 py-1 text-xs ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

  // Counts for status cards (from ALL leads, not just current page)
  const statusCounts = useMemo(() => {
    return (allLeadsForCounts || []).reduce<Record<string, number>>((acc, lead) => {
      const key = normalizeLeadStatus(lead.status);
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }, [allLeadsForCounts]);

  const todayFollowUps = allLeadsForCounts?.filter(l => isFollowUpToday(l.follow_up_date || l.next_follow_up_at)).length || 0;
  const overdueFollowUps = allLeadsForCounts?.filter(l => isFollowUpOverdue(l.follow_up_date || l.next_follow_up_at)).length || 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Counselor Calling Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {allLeadsForCounts?.length || data?.total || 0} leads • {isErpAdmin ? "All counselors" : "Your leads"}
            {todayFollowUps > 0 && <span className="ml-2 text-primary font-medium">🔔 {todayFollowUps} follow-ups today</span>}
            {overdueFollowUps > 0 && <span className="ml-2 text-destructive font-medium">⚠ {overdueFollowUps} overdue</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExcelImportExport
            tableType="erp_leads"
            userId={user?.id}
            existingData={data?.leads}
            onImportComplete={() => {
              queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
              queryClient.invalidateQueries({ queryKey: statusCountsQueryKey });
            }}
            label="Leads"
          />
          <Dialog open={addLeadOpen} onOpenChange={(o) => { setAddLeadOpen(o); if (!o) setDuplicateWarning(null); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                <Plus className="h-4 w-4 mr-1" />Add Lead
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Add New Lead</DialogTitle></DialogHeader>
              {duplicateWarning && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{duplicateWarning}</span>
                </div>
              )}
              <form onSubmit={(e) => { e.preventDefault(); addLead.mutate(); }} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Student Name *</Label>
                    <Input value={leadForm.name} onChange={(e) => setLeadForm(f => ({ ...f, name: e.target.value }))} required />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Mobile Number</Label>
                    <Input value={leadForm.phone} onChange={(e) => setLeadForm(f => ({ ...f, phone: e.target.value }))} onBlur={handlePhoneBlur} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Email</Label>
                    <Input type="email" value={leadForm.email} onChange={(e) => setLeadForm(f => ({ ...f, email: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Course Interested</Label>
                    <select className={selectClassName} value={leadForm.company} onChange={(e) => setLeadForm(f => ({ ...f, company: e.target.value }))}>
                      <option value="">Select course</option>
                      {courseOptions.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Lead Source</Label>
                    <select className={selectClassName} value={leadForm.source} onChange={(e) => setLeadForm(f => ({ ...f, source: e.target.value }))}>
                      <option value="">Select source</option>
                      {leadSources.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Follow-up Date</Label>
                    <Input type="date" value={leadForm.follow_up_date} onChange={(e) => setLeadForm(f => ({ ...f, follow_up_date: e.target.value }))} />
                  </div>
                  {isErpAdmin && (
                    <div className="col-span-2 space-y-1">
                      <Label className="text-xs">Assign To (auto if empty)</Label>
                      <select className={selectClassName} value={leadForm.assigned_to} onChange={(e) => setLeadForm(f => ({ ...f, assigned_to: e.target.value }))}>
                        <option value="">Auto-assign (Round Robin)</option>
                        {teamMembers?.map(m => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.full_name || m.email} ({leadCountsByUser?.[m.user_id] || 0} leads)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Notes</Label>
                  <Textarea value={leadForm.notes} onChange={(e) => setLeadForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
                </div>
                <Button type="submit" className="w-full" disabled={addLead.isPending}>
                  {addLead.isPending ? "Adding..." : "Add Lead"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Daily Follow-up Summary Widget */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-l-4 border-l-primary">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Today's Follow-ups</p>
          <p className="text-2xl font-bold text-foreground mt-1">{todayFollowUps}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-destructive">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Overdue</p>
          <p className="text-2xl font-bold text-destructive mt-1">{overdueFollowUps}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-green-500">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Completed Today</p>
          <p className="text-2xl font-bold text-foreground mt-1">
            {data?.leads.filter(l => l.last_call_at && isToday(new Date(l.last_call_at))).length || 0}
          </p>
        </Card>
        <Card className="p-4 border-l-4 border-l-orange-500">
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Pending Today</p>
          <p className="text-2xl font-bold text-foreground mt-1">
            {Math.max(0, todayFollowUps - (data?.leads.filter(l => l.last_call_at && isToday(new Date(l.last_call_at)) && isFollowUpToday(l.follow_up_date || l.next_follow_up_at)).length || 0))}
          </p>
        </Card>
      </div>

      {/* Today's Follow-ups Priority Section */}
      {todayFollowUps > 0 && followUpFilter === "all" && statusFilter === "all" && (
        <Card className="border-primary/30 bg-primary/5 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-primary/20 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">🔔 Today's Follow-ups ({todayFollowUps})</h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-primary/5">
                <TableHead className="font-semibold text-xs">Lead ID</TableHead>
                <TableHead className="font-semibold text-xs">Student Name</TableHead>
                <TableHead className="font-semibold text-xs">Phone</TableHead>
                <TableHead className="font-semibold text-xs">Course</TableHead>
                <TableHead className="font-semibold text-xs">Status</TableHead>
                <TableHead className="font-semibold text-xs">Last Call</TableHead>
                <TableHead className="font-semibold text-xs">Follow-up</TableHead>
                <TableHead className="font-semibold text-xs">Reminder Note</TableHead>
                <TableHead className="text-right font-semibold text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.leads
                .filter(l => isFollowUpToday(l.follow_up_date || l.next_follow_up_at))
                .map((lead, idx) => (
                  <TableRow key={lead.id} className="bg-primary/5 hover:bg-primary/10">
                    <TableCell className="text-xs font-mono font-semibold text-primary">AV{String(idx + 1).padStart(4, "0")}</TableCell>
                    <TableCell className="font-medium text-sm">
                      <button onClick={() => navigate(`/erp/lead-capture/${lead.id}`)} className="text-primary hover:underline text-left font-medium">{lead.name}</button>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline">{lead.phone || "—"}</a>
                        {lead.phone && (
                          <a href={`tel:${lead.phone}`} className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-green-100 hover:bg-green-200 dark:bg-green-900/30">
                            <Phone className="h-3 w-3 text-green-700 dark:text-green-400" />
                          </a>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                    <TableCell>
                      <Badge className={`${statusColors[lead.status]} text-[9px] border-0`}>{statusLabels[lead.status] || lead.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"}</TableCell>
                    <TableCell className="text-xs text-primary font-semibold">Today 🔔</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[150px] truncate">{lead.notes || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="default" size="sm" className="h-7 text-xs" onClick={() => { setSelectedLead(lead); setCallDialogOpen(true); }}>
                        <Phone className="h-3 w-3 mr-1" />Call Now
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Overdue Follow-ups Section */}
      {overdueFollowUps > 0 && followUpFilter === "all" && statusFilter === "all" && (
        <Card className="border-destructive/30 bg-destructive/5 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-destructive/20 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <h3 className="text-sm font-semibold text-foreground">⚠ Overdue Follow-ups ({overdueFollowUps})</h3>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-destructive/5">
                <TableHead className="font-semibold text-xs">Student Name</TableHead>
                <TableHead className="font-semibold text-xs">Phone</TableHead>
                <TableHead className="font-semibold text-xs">Course</TableHead>
                <TableHead className="font-semibold text-xs">Status</TableHead>
                <TableHead className="font-semibold text-xs">Overdue Since</TableHead>
                <TableHead className="font-semibold text-xs">Reminder Note</TableHead>
                <TableHead className="text-right font-semibold text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.leads
                .filter(l => isFollowUpOverdue(l.follow_up_date || l.next_follow_up_at))
                .map((lead) => {
                  const fDate = lead.follow_up_date || lead.next_follow_up_at;
                  return (
                    <TableRow key={lead.id} className="bg-destructive/5 hover:bg-destructive/10">
                      <TableCell className="font-medium text-sm">
                        <button onClick={() => navigate(`/erp/lead-capture/${lead.id}`)} className="text-primary hover:underline text-left font-medium">{lead.name}</button>
                      </TableCell>
                      <TableCell>
                        <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline">{lead.phone || "—"}</a>
                      </TableCell>
                      <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                      <TableCell><Badge className={`${statusColors[lead.status]} text-[9px] border-0`}>{statusLabels[lead.status]}</Badge></TableCell>
                      <TableCell className="text-xs text-destructive font-semibold">{fDate ? format(new Date(fDate), "dd MMM") : "—"} ⚠</TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[150px] truncate">{lead.notes || "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="destructive" size="sm" className="h-7 text-xs" onClick={() => { setSelectedLead(lead); setCallDialogOpen(true); }}>
                          <Phone className="h-3 w-3 mr-1" />Call Now
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Status Filter Cards */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {Object.entries(statusLabels).map(([key, label]) => {
          const count = statusCounts[key] || 0;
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

      {/* Filters Row */}
      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search Lead ID, name, phone..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <select
          className="flex h-9 items-center rounded-md border border-input bg-background px-3 text-sm"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
        >
          <option value="all">All Status</option>
          {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select
          className="flex h-9 items-center rounded-md border border-input bg-background px-3 text-sm"
          value={courseFilter}
          onChange={(e) => { setCourseFilter(e.target.value); setPage(0); }}
        >
          <option value="all">All Courses</option>
          {courseOptions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          className="flex h-9 items-center rounded-md border border-input bg-background px-3 text-sm"
          value={followUpFilter}
          onChange={(e) => setFollowUpFilter(e.target.value)}
        >
          <option value="all">All Follow-ups</option>
          <option value="today">📅 Today's Follow-ups</option>
          <option value="overdue">🔴 Overdue</option>
          <option value="upcoming">🟢 Upcoming</option>
        </select>
      </div>

      {/* Leads Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="h-[520px] overflow-auto">
          <Table className="min-w-[1100px]">
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="w-20 font-semibold">Lead ID</TableHead>
                <TableHead className="font-semibold">Student Name</TableHead>
                <TableHead className="font-semibold">Phone Number</TableHead>
                <TableHead className="font-semibold">Course</TableHead>
                <TableHead className="font-semibold">Lead Status</TableHead>
                <TableHead className="font-semibold">Last Call</TableHead>
                <TableHead className="font-semibold">Next Follow-up</TableHead>
                {isErpAdmin && <TableHead className="font-semibold">Counselor</TableHead>}
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={isErpAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filteredLeads.length === 0 ? (
                <TableRow><TableCell colSpan={isErpAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">No leads found</TableCell></TableRow>
              ) : (
                filteredLeads.map((lead, idx) => {
                  const fDate = lead.follow_up_date || lead.next_follow_up_at;
                  const isOverdue = isFollowUpOverdue(fDate);
                  const isTodayFU = isFollowUpToday(fDate);
                  return (
                    <TableRow
                      key={lead.id}
                      className={cn(
                        "hover:bg-muted/50 transition-colors",
                        isOverdue && "bg-destructive/5 border-l-2 border-l-destructive",
                        isTodayFU && !isOverdue && "bg-primary/5 border-l-2 border-l-primary"
                      )}
                    >
                      <TableCell className="text-xs font-mono font-semibold text-primary">{getLeadCode(idx)}</TableCell>
                      <TableCell className="font-medium">
                        <button onClick={() => navigate(`/erp/lead-capture/${lead.id}`)} className="text-primary hover:underline text-left font-medium">{lead.name}</button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline font-medium">{lead.phone || "—"}</a>
                          {lead.phone && (
                            <a href={`tel:${lead.phone}`} className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 transition-colors">
                              <Phone className="h-3 w-3 text-green-700 dark:text-green-400" />
                            </a>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                      <TableCell>
                        <select
                          className={`h-7 text-[10px] rounded-full font-medium cursor-pointer border-0 pl-3 pr-6 py-1 focus:ring-1 focus:ring-primary bg-no-repeat bg-[length:12px] bg-[right_4px_center] transition-all duration-200 hover:opacity-80 ${statusColors[lead.status]}`}
                          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
                          value={lead.status}
                          onChange={(e) => updateStatus.mutate({ id: lead.id, newStatus: e.target.value })}
                        >
                          {Object.entries(statusLabels).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"}
                      </TableCell>
                      <TableCell>
                        <Popover open={followUpLeadId === lead.id} onOpenChange={(o) => {
                          if (o) {
                            setFollowUpLeadId(lead.id);
                            setFollowUpDate(fDate ? new Date(fDate) : undefined);
                          } else {
                            setFollowUpLeadId(null);
                          }
                        }}>
                          <PopoverTrigger asChild>
                            <button className={cn(
                              "text-xs hover:underline cursor-pointer flex items-center gap-1",
                              isOverdue && "text-destructive font-semibold",
                              isTodayFU && !isOverdue && "text-primary font-semibold",
                              !isOverdue && !isTodayFU && "text-muted-foreground"
                            )}>
                              <CalendarIcon className="h-3 w-3" />
                              {fDate ? format(new Date(fDate), "dd MMM") : "Set"}
                              {isOverdue && " ⚠"}
                              {isTodayFU && " 🔔"}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={followUpDate}
                              onSelect={(d) => {
                                if (d) {
                                  setFollowUpDate(d);
                                  updateFollowUp.mutate({ id: lead.id, date: d.toISOString() });
                                }
                              }}
                              className={cn("p-3 pointer-events-auto")}
                            />
                          </PopoverContent>
                        </Popover>
                      </TableCell>
                      {isErpAdmin && <TableCell className="text-xs">{getCounselorName(lead.assigned_to)}</TableCell>}
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => { setSelectedLead(lead); setCallDialogOpen(true); }}>
                            <Phone className="h-3 w-3 mr-1" />Log Call
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setSelectedLead(lead); setNoteText(lead.notes || ""); setNoteDialogOpen(true); }}>
                            <MessageSquare className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Log Call Dialog */}
      <Dialog open={callDialogOpen} onOpenChange={setCallDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Call — {selectedLead?.name}</DialogTitle></DialogHeader>
          <div className="mb-3 p-3 rounded-lg bg-muted text-sm space-y-1">
            <p><span className="text-muted-foreground">Phone:</span> <a href={`tel:${selectedLead?.phone}`} className="text-primary font-medium">{selectedLead?.phone || "N/A"}</a></p>
            <p><span className="text-muted-foreground">Course:</span> {selectedLead?.company || "N/A"}</p>
            <p><span className="text-muted-foreground">Current Status:</span> {statusLabels[selectedLead?.status] || selectedLead?.status}</p>
            <p><span className="text-muted-foreground">Calls Made:</span> {selectedLead?.call_count || 0}</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); logCall.mutate(); }} className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Minutes</Label>
                <Input type="number" min="0" value={callForm.duration_min} onChange={(e) => setCallForm(f => ({ ...f, duration_min: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Seconds</Label>
                <Input type="number" min="0" max="59" value={callForm.duration_sec} onChange={(e) => setCallForm(f => ({ ...f, duration_sec: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Outcome</Label>
                <select className={selectClassName} value={callForm.outcome} onChange={(e) => setCallForm(f => ({ ...f, outcome: e.target.value }))}>
                  <option value="answered">Connected / Answered</option>
                  <option value="no_answer">No Answer</option>
                  <option value="busy">Busy / Switch Off</option>
                  <option value="voicemail">No Service / Voicemail</option>
                  <option value="wrong_number">Wrong Number</option>
                  <option value="callback_requested">Callback Requested</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Update Status After Call</Label>
              <select className={selectClassName} value={callForm.new_status} onChange={(e) => setCallForm(f => ({ ...f, new_status: e.target.value }))}>
                <option value="">Keep current</option>
                {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Call Notes *</Label>
              <Textarea value={callForm.notes} onChange={(e) => setCallForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="What was discussed?" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Next Follow-up Date</Label>
                <Input type="date" value={callForm.next_follow_up} onChange={(e) => setCallForm(f => ({ ...f, next_follow_up: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Follow-up Reminder Note</Label>
                <Input value={callForm.follow_up_note} onChange={(e) => setCallForm(f => ({ ...f, follow_up_note: e.target.value }))} placeholder="e.g. Call for fee discussion" />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={logCall.isPending}>
              {logCall.isPending ? "Logging..." : "Log Call & Save Follow-up"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Notes/History Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Lead Details — {selectedLead?.name}</DialogTitle></DialogHeader>
          <Tabs defaultValue="notes" className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="notes" className="flex-1">Notes</TabsTrigger>
              <TabsTrigger value="calls" className="flex-1">Calls ({callHistory?.length || 0})</TabsTrigger>
              <TabsTrigger value="timeline" className="flex-1">Timeline</TabsTrigger>
            </TabsList>
            <TabsContent value="notes" className="space-y-3 mt-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <p><span className="text-muted-foreground">Phone:</span> {selectedLead?.phone}</p>
                <p><span className="text-muted-foreground">Email:</span> {selectedLead?.email}</p>
                <p><span className="text-muted-foreground">Course:</span> {selectedLead?.company}</p>
                <p><span className="text-muted-foreground">Source:</span> {selectedLead?.source}</p>
                <p><span className="text-muted-foreground">Score:</span> {selectedLead && calculateLeadScore(selectedLead)}/100</p>
                <p><span className="text-muted-foreground">Calls:</span> {selectedLead?.call_count || 0}</p>
              </div>
              <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={4} placeholder="Add notes about this lead..." />
              <Button size="sm" onClick={() => saveNote.mutate()} disabled={saveNote.isPending}>Save Notes</Button>
            </TabsContent>
            <TabsContent value="calls" className="mt-3">
              {callHistory?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No calls logged yet</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {callHistory?.map((call) => (
                    <div key={call.id} className="p-3 rounded-lg bg-muted text-sm">
                      <div className="flex items-center justify-between mb-1">
                        <Badge variant="outline" className="text-xs">{call.outcome}</Badge>
                        <span className="text-xs text-muted-foreground">{format(new Date(call.created_at), "dd MMM yyyy, h:mm a")}</span>
                      </div>
                      <p className="text-xs">Duration: {call.duration_minutes}m {call.duration_seconds}s</p>
                      {call.notes && <p className="text-xs text-muted-foreground mt-1">{call.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
            <TabsContent value="timeline" className="mt-3">
              {timeline?.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No activity yet</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {timeline?.map((entry) => (
                    <div key={entry.id} className="flex items-start gap-3 py-2 border-b border-border last:border-0">
                      <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-foreground">{entry.action_type.replace(/_/g, " ")}</p>
                        {entry.notes && <p className="text-xs text-muted-foreground">{entry.notes}</p>}
                        <p className="text-[10px] text-muted-foreground/60">{format(new Date(entry.created_at), "dd MMM yyyy, h:mm a")}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
