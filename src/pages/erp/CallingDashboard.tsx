import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Phone, ChevronLeft, ChevronRight, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const statusLabels: Record<string, string> = {
  new: "New Lead",
  contacted: "Connected",
  interested: "Interested",
  follow_up: "Call Back Later",
  converted: "Admission Done",
  not_interested: "Not Interested",
};

const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  contacted: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  interested: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  follow_up: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  converted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  not_interested: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const PAGE_SIZE = 20;

export default function CallingDashboard() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [addLeadOpen, setAddLeadOpen] = useState(false);

  const [callForm, setCallForm] = useState({
    duration_min: "0", duration_sec: "0", outcome: "answered" as string, notes: "", new_status: "",
  });

  const [noteText, setNoteText] = useState("");

  const [leadForm, setLeadForm] = useState({
    name: "", phone: "", email: "", company: "", source: "", notes: "",
    status: "new", follow_up_date: "",
  });

  // Fetch leads assigned to current counselor
  const { data, isLoading } = useQuery({
    queryKey: ["counselor-leads", search, statusFilter, page, user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      // Non-admin counselors see only their assigned leads
      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }

      if (search) {
        query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%`);
      }
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter as any);
      }

      const { data, count, error } = await query;
      if (error) throw error;
      return { leads: data || [], total: count || 0 };
    },
  });

  // Fetch call notes/timeline for selected lead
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

  // Log call mutation
  const logCall = useMutation({
    mutationFn: async () => {
      if (!selectedLead) return;

      // Log the call
      await supabase.from("erp_call_logs").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        duration_minutes: parseInt(callForm.duration_min) || 0,
        duration_seconds: parseInt(callForm.duration_sec) || 0,
        outcome: callForm.outcome as any,
        notes: callForm.notes || null,
      });

      // Update lead
      const updates: any = {
        call_count: (selectedLead.call_count || 0) + 1,
        last_call_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      };
      if (callForm.new_status) {
        updates.status = callForm.new_status;
      }
      await supabase.from("erp_leads").update(updates).eq("id", selectedLead.id);

      // Timeline entry
      await supabase.from("lead_timeline").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        action_type: "call_logged",
        new_value: callForm.outcome,
        notes: callForm.notes || `Call: ${callForm.outcome}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead-call-history"] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline"] });
      setCallDialogOpen(false);
      setCallForm({ duration_min: "0", duration_sec: "0", outcome: "answered", notes: "", new_status: "" });
      toast({ title: "Call logged successfully" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Save note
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

  // Update status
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
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      toast({ title: "Status updated" });
    },
  });

  // Add new lead
  const addLead = useMutation({
    mutationFn: async () => {
      const { data: inserted, error } = await supabase.from("erp_leads").insert({
        name: leadForm.name,
        phone: leadForm.phone || null,
        email: leadForm.email || null,
        company: leadForm.company || null,
        source: leadForm.source || null,
        notes: leadForm.notes || null,
        status: leadForm.status as any,
        follow_up_date: leadForm.follow_up_date || null,
        assigned_to: user?.id,
        created_by: user?.id,
      }).select("id").single();
      if (error) throw error;

      await supabase.from("lead_timeline").insert({
        lead_id: inserted.id,
        user_id: user?.id!,
        action_type: "lead_created",
        notes: "Lead created",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counselor-leads"] });
      setAddLeadOpen(false);
      setLeadForm({ name: "", phone: "", email: "", company: "", source: "", notes: "", status: "new", follow_up_date: "" });
      toast({ title: "Lead added" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const totalPages = Math.ceil((data?.total || 0) / PAGE_SIZE);

  // Generate display Lead ID
  const getLeadCode = (index: number) => `AV${String(page * PAGE_SIZE + index + 1).padStart(4, "0")}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Calling Dashboard</h1>
          <p className="text-sm text-muted-foreground">{data?.total || 0} leads assigned to you</p>
        </div>
        <Dialog open={addLeadOpen} onOpenChange={setAddLeadOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
              <Plus className="h-4 w-4 mr-1" />Add Lead
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add New Lead</DialogTitle></DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); addLead.mutate(); }} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Name *</Label>
                  <Input value={leadForm.name} onChange={(e) => setLeadForm(f => ({ ...f, name: e.target.value }))} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Phone</Label>
                  <Input value={leadForm.phone} onChange={(e) => setLeadForm(f => ({ ...f, phone: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email</Label>
                  <Input type="email" value={leadForm.email} onChange={(e) => setLeadForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Course Interested</Label>
                  <Input value={leadForm.company} onChange={(e) => setLeadForm(f => ({ ...f, company: e.target.value }))} placeholder="e.g. MBA, BBA" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Lead Source</Label>
                  <Select value={leadForm.source} onValueChange={(v) => setLeadForm(f => ({ ...f, source: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="website">Website</SelectItem>
                      <SelectItem value="facebook">Facebook Ads</SelectItem>
                      <SelectItem value="instagram">Instagram Ads</SelectItem>
                      <SelectItem value="google">Google Ads</SelectItem>
                      <SelectItem value="referral">Referral</SelectItem>
                      <SelectItem value="walkin">Walk-in</SelectItem>
                      <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Follow-up Date</Label>
                  <Input type="date" value={leadForm.follow_up_date} onChange={(e) => setLeadForm(f => ({ ...f, follow_up_date: e.target.value }))} />
                </div>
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

      {/* Status Filter Cards */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {Object.entries(statusLabels).map(([key, label]) => {
          const count = key === "all" ? data?.total : (data?.leads.filter(l => l.status === key).length || 0);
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

      {/* Search */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search name, phone, email..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
      </div>

      {/* Leads Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <ScrollArea className="h-[500px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Lead ID</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Call</TableHead>
                <TableHead>Next Follow-up</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : data?.leads.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No leads found</TableCell></TableRow>
              ) : (
                data?.leads.map((lead, idx) => (
                  <TableRow key={lead.id} className="hover:bg-muted/50">
                    <TableCell className="text-xs font-mono text-muted-foreground">{getLeadCode(idx)}</TableCell>
                    <TableCell className="font-medium text-foreground">{lead.name}</TableCell>
                    <TableCell>
                      <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline">{lead.phone || "—"}</a>
                    </TableCell>
                    <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{lead.source || "—"}</TableCell>
                    <TableCell>
                      <Select
                        value={lead.status}
                        onValueChange={(v) => updateStatus.mutate({ id: lead.id, newStatus: v })}
                      >
                        <SelectTrigger className="h-7 text-xs w-[130px]">
                          <Badge className={`${statusColors[lead.status]} text-[10px] border-0`}>
                            {statusLabels[lead.status] || lead.status}
                          </Badge>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(statusLabels).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.follow_up_date ? format(new Date(lead.follow_up_date), "dd MMM") :
                       lead.next_follow_up_at ? format(new Date(lead.next_follow_up_at), "dd MMM") : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setSelectedLead(lead);
                            setCallDialogOpen(true);
                          }}
                        >
                          <Phone className="h-3 w-3 mr-1" />Call
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setSelectedLead(lead);
                            setNoteText(lead.notes || "");
                            setNoteDialogOpen(true);
                          }}
                        >
                          <MessageSquare className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-sm text-muted-foreground">Page {page + 1} of {totalPages}</p>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </Card>

      {/* Log Call Dialog */}
      <Dialog open={callDialogOpen} onOpenChange={setCallDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Call — {selectedLead?.name}</DialogTitle></DialogHeader>
          <div className="mb-3 p-3 rounded-lg bg-muted text-sm">
            <p><span className="text-muted-foreground">Phone:</span> {selectedLead?.phone || "N/A"}</p>
            <p><span className="text-muted-foreground">Course:</span> {selectedLead?.company || "N/A"}</p>
            <p><span className="text-muted-foreground">Current Status:</span> {statusLabels[selectedLead?.status] || selectedLead?.status}</p>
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
                <Select value={callForm.outcome} onValueChange={(v) => setCallForm(f => ({ ...f, outcome: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="answered">Answered</SelectItem>
                    <SelectItem value="no_answer">No Answer</SelectItem>
                    <SelectItem value="busy">Busy</SelectItem>
                    <SelectItem value="voicemail">Voicemail</SelectItem>
                    <SelectItem value="wrong_number">Wrong Number</SelectItem>
                    <SelectItem value="callback_requested">Callback</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Update Status (optional)</Label>
              <Select value={callForm.new_status} onValueChange={(v) => setCallForm(f => ({ ...f, new_status: v }))}>
                <SelectTrigger><SelectValue placeholder="Keep current" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Keep current</SelectItem>
                  {Object.entries(statusLabels).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Call Notes *</Label>
              <Textarea value={callForm.notes} onChange={(e) => setCallForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="What was discussed?" required />
            </div>
            <Button type="submit" className="w-full" disabled={logCall.isPending}>
              {logCall.isPending ? "Logging..." : "Log Call"}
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
              <TabsTrigger value="calls" className="flex-1">Call History ({callHistory?.length || 0})</TabsTrigger>
              <TabsTrigger value="timeline" className="flex-1">Timeline</TabsTrigger>
            </TabsList>
            <TabsContent value="notes" className="space-y-3 mt-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <p><span className="text-muted-foreground">Phone:</span> {selectedLead?.phone}</p>
                <p><span className="text-muted-foreground">Email:</span> {selectedLead?.email}</p>
                <p><span className="text-muted-foreground">Course:</span> {selectedLead?.company}</p>
                <p><span className="text-muted-foreground">Source:</span> {selectedLead?.source}</p>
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
