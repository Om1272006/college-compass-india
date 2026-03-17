import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ArrowLeft, Phone, Mail, MapPin, BookOpen, Globe, Calendar,
  MessageSquare, Clock, User, Edit, Save, PhoneCall
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useState } from "react";

const statusLabels: Record<string, string> = {
  new: "New Lead",
  contacted: "Contacted",
  interested: "Interested",
  follow_up: "Follow-up Required",
  converted: "Converted",
  not_interested: "Not Interested",
};

const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  contacted: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  interested: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  follow_up: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  converted: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  not_interested: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const sourceLabels: Record<string, string> = {
  website: "Website Form",
  facebook: "Facebook Ads",
  instagram: "Instagram Ads",
  google: "Google Ads",
  referral: "College Referral",
  walkin: "Walk-in",
  whatsapp: "WhatsApp",
  manual: "Manual Entry",
};

export default function LeadCaptureDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [callForm, setCallForm] = useState({
    duration_min: "0", duration_sec: "0", outcome: "answered" as string, notes: "",
  });

  const { data: lead, isLoading } = useQuery({
    queryKey: ["lead-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("erp_leads").select("*").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: callHistory } = useQuery({
    queryKey: ["lead-calls", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_call_logs")
        .select("*")
        .eq("lead_id", id!)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!id,
  });

  const { data: timeline } = useQuery({
    queryKey: ["lead-timeline-detail", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("lead_timeline")
        .select("*")
        .eq("lead_id", id!)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!id,
  });

  const { data: counselor } = useQuery({
    queryKey: ["lead-counselor", lead?.assigned_to],
    queryFn: async () => {
      if (!lead?.assigned_to) return null;
      const { data } = await supabase.from("profiles").select("*").eq("user_id", lead.assigned_to).single();
      return data;
    },
    enabled: !!lead?.assigned_to,
  });

  const updateStatus = useMutation({
    mutationFn: async (newStatus: string) => {
      await supabase.from("erp_leads").update({
        status: newStatus as any,
        last_activity_at: new Date().toISOString(),
      }).eq("id", id!);
      await supabase.from("lead_timeline").insert({
        lead_id: id!,
        user_id: user?.id!,
        action_type: "status_changed",
        new_value: newStatus,
        old_value: lead?.status,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline-detail", id] });
      toast({ title: "Status updated" });
    },
  });

  const saveNotes = useMutation({
    mutationFn: async () => {
      await supabase.from("erp_leads").update({
        notes: noteText,
        last_note_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      }).eq("id", id!);
      await supabase.from("lead_timeline").insert({
        lead_id: id!,
        user_id: user?.id!,
        action_type: "note_added",
        notes: noteText,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline-detail", id] });
      toast({ title: "Notes saved" });
    },
  });

  const logCall = useMutation({
    mutationFn: async () => {
      await supabase.from("erp_call_logs").insert({
        lead_id: id!,
        user_id: user?.id!,
        duration_minutes: parseInt(callForm.duration_min) || 0,
        duration_seconds: parseInt(callForm.duration_sec) || 0,
        outcome: callForm.outcome as any,
        notes: callForm.notes || null,
      });
      await supabase.from("erp_leads").update({
        call_count: (lead?.call_count || 0) + 1,
        last_call_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      }).eq("id", id!);
      await supabase.from("lead_timeline").insert({
        lead_id: id!,
        user_id: user?.id!,
        action_type: "call_logged",
        new_value: callForm.outcome,
        notes: callForm.notes || `Call: ${callForm.outcome}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-calls", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline-detail", id] });
      setCallDialogOpen(false);
      setCallForm({ duration_min: "0", duration_sec: "0", outcome: "answered", notes: "" });
      toast({ title: "Call logged" });
    },
  });

  if (isLoading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading...</div>;
  if (!lead) return <div className="text-center py-20 text-muted-foreground">Lead not found</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">{lead.name}</h1>
              <Badge className={`${statusColors[lead.status]} border-0`}>
                {statusLabels[lead.status] || lead.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Lead ID: <span className="font-mono font-medium text-primary">AV{String(1001).padStart(4, "0")}</span>
              {" "} • Created {format(new Date(lead.created_at), "dd MMM yyyy, h:mm a")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href={`tel:${lead.phone}`}><Phone className="h-4 w-4 mr-1" /> Call</a>
          </Button>
          <Button size="sm" onClick={() => setCallDialogOpen(true)}>
            <PhoneCall className="h-4 w-4 mr-1" /> Log Call
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Lead Info */}
        <div className="lg:col-span-1 space-y-4">
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4">Student Details</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-foreground">{lead.name}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <a href={`tel:${lead.phone}`} className="text-primary hover:underline">{lead.phone || "—"}</a>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-foreground">{lead.email || "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <span className="text-foreground">{lead.company || "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-foreground capitalize">{sourceLabels[lead.source || ""] || lead.source || "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-foreground">{format(new Date(lead.created_at), "dd MMM yyyy")}</span>
              </div>
            </div>
          </Card>

          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4">Lead Status</h3>
            <Select value={lead.status} onValueChange={(v) => updateStatus.mutate(v)}>
              <SelectTrigger>
                <Badge className={`${statusColors[lead.status]} border-0`}>
                  {statusLabels[lead.status] || lead.status}
                </Badge>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(statusLabels).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Card>

          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-3">Quick Stats</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 rounded-lg bg-muted/50">
                <p className="text-xl font-bold text-foreground">{lead.call_count || 0}</p>
                <p className="text-xs text-muted-foreground">Calls Made</p>
              </div>
              <div className="text-center p-3 rounded-lg bg-muted/50">
                <p className="text-xl font-bold text-foreground">
                  {lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"}
                </p>
                <p className="text-xs text-muted-foreground">Last Call</p>
              </div>
            </div>
            {counselor && (
              <div className="mt-3 p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Assigned Counselor</p>
                <p className="text-sm font-medium text-foreground">{counselor.full_name || counselor.email}</p>
              </div>
            )}
          </Card>
        </div>

        {/* Activity */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="notes">
            <TabsList className="w-full">
              <TabsTrigger value="notes" className="flex-1">Notes</TabsTrigger>
              <TabsTrigger value="calls" className="flex-1">Call History ({callHistory?.length || 0})</TabsTrigger>
              <TabsTrigger value="timeline" className="flex-1">Timeline</TabsTrigger>
            </TabsList>

            <TabsContent value="notes" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                <Textarea
                  value={noteText || lead.notes || ""}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={6}
                  placeholder="Add notes about this lead..."
                  className="mb-3"
                />
                <Button size="sm" onClick={() => saveNotes.mutate()} disabled={saveNotes.isPending}>
                  <Save className="h-4 w-4 mr-1" /> Save Notes
                </Button>
              </Card>
            </TabsContent>

            <TabsContent value="calls" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                {callHistory?.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <PhoneCall className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">No calls logged yet</p>
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => setCallDialogOpen(true)}>
                      Log First Call
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {callHistory?.map((call) => (
                      <div key={call.id} className="p-4 rounded-lg bg-muted/50">
                        <div className="flex items-center justify-between mb-2">
                          <Badge variant="outline" className="text-xs capitalize">{call.outcome.replace(/_/g, " ")}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(call.created_at), "dd MMM yyyy, h:mm a")}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Duration: {call.duration_minutes}m {call.duration_seconds}s
                        </p>
                        {call.notes && <p className="text-sm text-foreground mt-2">{call.notes}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="timeline" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                {timeline?.length === 0 ? (
                  <p className="text-center py-8 text-sm text-muted-foreground">No activity yet</p>
                ) : (
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
                    <div className="space-y-4">
                      {timeline?.map((entry) => (
                        <div key={entry.id} className="flex gap-4 relative">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center z-10 shrink-0">
                            {entry.action_type === "call_logged" ? (
                              <Phone className="h-3.5 w-3.5 text-primary" />
                            ) : entry.action_type === "status_changed" ? (
                              <Edit className="h-3.5 w-3.5 text-primary" />
                            ) : entry.action_type === "note_added" ? (
                              <MessageSquare className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-primary" />
                            )}
                          </div>
                          <div className="flex-1 pb-4">
                            <p className="text-sm font-medium text-foreground capitalize">
                              {entry.action_type.replace(/_/g, " ")}
                            </p>
                            {entry.new_value && (
                              <p className="text-xs text-muted-foreground">
                                {entry.old_value && <><span>{entry.old_value}</span> → </>}
                                <span className="font-medium">{entry.new_value}</span>
                              </p>
                            )}
                            {entry.notes && <p className="text-xs text-muted-foreground mt-1">{entry.notes}</p>}
                            <p className="text-[10px] text-muted-foreground/60 mt-1">
                              {format(new Date(entry.created_at), "dd MMM yyyy, h:mm a")}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Log Call Dialog */}
      <Dialog open={callDialogOpen} onOpenChange={setCallDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Call — {lead.name}</DialogTitle></DialogHeader>
          <div className="mb-3 p-3 rounded-lg bg-muted text-sm space-y-1">
            <p><span className="text-muted-foreground">Phone:</span> <a href={`tel:${lead.phone}`} className="text-primary">{lead.phone || "N/A"}</a></p>
            <p><span className="text-muted-foreground">Course:</span> {lead.company || "N/A"}</p>
            <p><span className="text-muted-foreground">Calls Made:</span> {lead.call_count || 0}</p>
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
              <Label className="text-xs">Call Notes</Label>
              <Textarea value={callForm.notes} onChange={(e) => setCallForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="What was discussed?" />
            </div>
            <Button type="submit" className="w-full" disabled={logCall.isPending}>
              {logCall.isPending ? "Logging..." : "Log Call"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
