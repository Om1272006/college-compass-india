import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Bell, Phone, Calendar, Clock, AlertTriangle, CheckCircle2, ListTodo } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, isToday, isBefore, addDays, startOfDay } from "date-fns";

const statusLabels: Record<string, string> = {
  new: "New Lead", contacted: "Attempted", interested: "Interested",
  follow_up: "Call Back Later", converted: "Admission Done", not_interested: "Not Interested",
};
const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  contacted: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  interested: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  follow_up: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  converted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  not_interested: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

export default function FollowUpsPage() {
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<"today" | "overdue" | "upcoming" | "all">("today");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [newDate, setNewDate] = useState("");
  const [rescheduleNote, setRescheduleNote] = useState("");

  // Fetch ALL follow-ups (for summary counts)
  const { data: allFollowups } = useQuery({
    queryKey: ["followups-all-counts", user?.id],
    queryFn: async () => {
      let query = supabase
        .from("erp_leads")
        .select("id, follow_up_date, next_follow_up_at, last_call_at, status")
        .not("status", "in", '("converted","not_interested")')
        .not("follow_up_date", "is", null);

      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }
      const { data } = await query;
      return data || [];
    },
  });

  // Compute summary counts
  const today = startOfDay(new Date());
  const totalToday = allFollowups?.filter(l => l.follow_up_date && isToday(new Date(l.follow_up_date))).length || 0;
  const completedToday = allFollowups?.filter(l => l.follow_up_date && isToday(new Date(l.follow_up_date)) && l.last_call_at && isToday(new Date(l.last_call_at))).length || 0;
  const pendingToday = totalToday - completedToday;
  const overdueCount = allFollowups?.filter(l => l.follow_up_date && isBefore(new Date(l.follow_up_date), today) && !isToday(new Date(l.follow_up_date))).length || 0;

  const { data: followups, isLoading } = useQuery({
    queryKey: ["followups", filter, user?.id],
    queryFn: async () => {
      const todayStr = startOfDay(new Date()).toISOString();
      const tomorrow = startOfDay(addDays(new Date(), 1)).toISOString();
      const weekLater = startOfDay(addDays(new Date(), 7)).toISOString();

      let query = supabase
        .from("erp_leads")
        .select("*")
        .not("status", "in", '("converted","not_interested")')
        .order("follow_up_date", { ascending: true });

      if (!isErpAdmin) {
        query = query.eq("assigned_to", user?.id || "");
      }

      if (filter === "today") {
        query = query.gte("follow_up_date", todayStr).lt("follow_up_date", tomorrow);
      } else if (filter === "overdue") {
        query = query.lt("follow_up_date", todayStr).not("follow_up_date", "is", null);
      } else if (filter === "upcoming") {
        query = query.gte("follow_up_date", tomorrow).lte("follow_up_date", weekLater);
      } else {
        query = query.not("follow_up_date", "is", null);
      }

      const { data } = await query;
      return data || [];
    },
  });

  const reschedule = useMutation({
    mutationFn: async () => {
      if (!selectedLead || !newDate) return;
      await supabase.from("erp_leads").update({
        follow_up_date: newDate,
        next_follow_up_at: newDate,
        notes: rescheduleNote || selectedLead.notes,
        last_activity_at: new Date().toISOString(),
      }).eq("id", selectedLead.id);

      await supabase.from("lead_timeline").insert({
        lead_id: selectedLead.id,
        user_id: user?.id!,
        action_type: "followup_rescheduled",
        new_value: newDate,
        notes: rescheduleNote || `Follow-up rescheduled to ${newDate}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["followups"] });
      queryClient.invalidateQueries({ queryKey: ["followups-all-counts"] });
      setRescheduleOpen(false);
      setNewDate("");
      setRescheduleNote("");
      toast({ title: "Follow-up rescheduled" });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Bell className="h-6 w-6 text-primary" /> Follow-up Reminders
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage and track all your follow-up tasks
        </p>
      </div>

      {/* Daily Follow-up Summary Widget */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4 border-l-4 border-l-primary cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilter("today")}>
          <div className="flex items-center gap-2 mb-1">
            <ListTodo className="h-4 w-4 text-primary" />
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Today's Follow-ups</p>
          </div>
          <p className="text-2xl font-bold text-foreground">{totalToday}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-green-500">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Completed</p>
          </div>
          <p className="text-2xl font-bold text-green-600">{completedToday}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-orange-500">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="h-4 w-4 text-orange-500" />
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Pending</p>
          </div>
          <p className="text-2xl font-bold text-orange-600">{pendingToday}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-destructive cursor-pointer hover:shadow-md transition-shadow" onClick={() => setFilter("overdue")}>
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Overdue</p>
          </div>
          <p className="text-2xl font-bold text-destructive">{overdueCount}</p>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {[
          { key: "today", label: "Today", icon: Clock },
          { key: "overdue", label: `Overdue ${overdueCount > 0 ? `(${overdueCount})` : ""}`, icon: AlertTriangle },
          { key: "upcoming", label: "Upcoming (7d)", icon: Calendar },
          { key: "all", label: "All", icon: Bell },
        ].map(({ key, label, icon: Icon }) => (
          <Button
            key={key}
            variant={filter === key ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(key as any)}
            className="text-xs"
          >
            <Icon className="h-3 w-3 mr-1" />{label}
          </Button>
        ))}
      </div>

      {/* Follow-ups Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-semibold">Lead ID</TableHead>
              <TableHead className="font-semibold">Student Name</TableHead>
              <TableHead className="font-semibold">Phone</TableHead>
              <TableHead className="font-semibold">Course</TableHead>
              <TableHead className="font-semibold">Lead Status</TableHead>
              <TableHead className="font-semibold">Last Call</TableHead>
              <TableHead className="font-semibold">Next Follow-up</TableHead>
              <TableHead className="font-semibold">Reminder Note</TableHead>
              <TableHead className="text-right font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : followups?.length === 0 ? (
              <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No follow-ups {filter === "today" ? "scheduled for today" : filter === "overdue" ? "overdue" : ""}</TableCell></TableRow>
            ) : (
              followups?.map((lead, idx) => {
                const fDate = lead.follow_up_date ? new Date(lead.follow_up_date) : null;
                const isOverdue = fDate && isBefore(fDate, startOfDay(new Date())) && !isToday(fDate);
                const isTodayDate = fDate && isToday(fDate);
                return (
                  <TableRow key={lead.id} className={isOverdue ? "bg-destructive/5 border-l-2 border-l-destructive" : isTodayDate ? "bg-primary/5 border-l-2 border-l-primary" : ""}>
                    <TableCell className="text-xs font-mono font-semibold text-primary">AV{String(idx + 1).padStart(4, "0")}</TableCell>
                    <TableCell className="font-medium text-foreground">{lead.name}</TableCell>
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
                      <Badge className={`${statusColors[lead.status]} text-[10px] border-0`}>
                        {statusLabels[lead.status] || lead.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className={isOverdue ? "text-destructive font-semibold" : isTodayDate ? "text-primary font-semibold" : "text-muted-foreground"}>
                        {fDate ? format(fDate, "dd MMM yyyy") : "—"}
                        {isOverdue && " ⚠"}
                        {isTodayDate && " 🔔"}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[180px]">
                      <span className="truncate block">{lead.notes || "—"}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                          <a href={`tel:${lead.phone}`}><Phone className="h-3 w-3 mr-1" />Call</a>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            setSelectedLead(lead);
                            setRescheduleNote(lead.notes || "");
                            setRescheduleOpen(true);
                          }}
                        >
                          <Calendar className="h-3 w-3 mr-1" />Reschedule
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Reschedule Dialog */}
      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reschedule Follow-up — {selectedLead?.name}</DialogTitle></DialogHeader>
          <div className="p-3 rounded-lg bg-muted text-sm space-y-1 mb-2">
            <p><span className="text-muted-foreground">Phone:</span> {selectedLead?.phone || "N/A"}</p>
            <p><span className="text-muted-foreground">Course:</span> {selectedLead?.company || "N/A"}</p>
            <p><span className="text-muted-foreground">Current Status:</span> {statusLabels[selectedLead?.status] || selectedLead?.status}</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); reschedule.mutate(); }} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">New Follow-up Date *</Label>
              <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reminder Note / Message</Label>
              <Textarea value={rescheduleNote} onChange={(e) => setRescheduleNote(e.target.value)} rows={2} placeholder="e.g. Call for fee discussion, Send brochure..." />
            </div>
            <Button type="submit" className="w-full" disabled={reschedule.isPending}>
              {reschedule.isPending ? "Saving..." : "Reschedule & Save Note"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
