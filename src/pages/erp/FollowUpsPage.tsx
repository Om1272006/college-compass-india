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
import { Bell, Phone, Calendar, Clock, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, isToday, isBefore, isAfter, addDays, startOfDay } from "date-fns";

const statusLabels: Record<string, string> = {
  new: "New Lead", contacted: "Connected", interested: "Interested",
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

  const { data: followups, isLoading } = useQuery({
    queryKey: ["followups", filter, user?.id],
    queryFn: async () => {
      const today = startOfDay(new Date()).toISOString();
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
        query = query.gte("follow_up_date", today).lt("follow_up_date", tomorrow);
      } else if (filter === "overdue") {
        query = query.lt("follow_up_date", today).not("follow_up_date", "is", null);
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
      setRescheduleOpen(false);
      setNewDate("");
      setRescheduleNote("");
      toast({ title: "Follow-up rescheduled" });
    },
  });

  const overdueCount = followups?.filter(l => l.follow_up_date && isBefore(new Date(l.follow_up_date), startOfDay(new Date()))).length || 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Bell className="h-6 w-6 text-primary" /> Follow-up Reminders
        </h1>
        <p className="text-sm text-muted-foreground">
          {followups?.length || 0} follow-ups {filter === "today" ? "for today" : filter === "overdue" ? "overdue" : ""}
        </p>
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
              <TableHead>Student Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Follow-up Date</TableHead>
              <TableHead>Reminder</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : followups?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No follow-ups {filter === "today" ? "scheduled for today" : ""}</TableCell></TableRow>
            ) : (
              followups?.map((lead) => {
                const fDate = lead.follow_up_date ? new Date(lead.follow_up_date) : null;
                const isOverdue = fDate && isBefore(fDate, startOfDay(new Date()));
                const isTodayDate = fDate && isToday(fDate);
                return (
                  <TableRow key={lead.id} className={isOverdue ? "bg-red-50 dark:bg-red-900/10" : ""}>
                    <TableCell className="font-medium text-foreground">{lead.name}</TableCell>
                    <TableCell>
                      <a href={`tel:${lead.phone}`} className="text-sm text-primary hover:underline">{lead.phone || "—"}</a>
                    </TableCell>
                    <TableCell className="text-sm">{lead.company || "—"}</TableCell>
                    <TableCell>
                      <Badge className={`${statusColors[lead.status]} text-[10px] border-0`}>
                        {statusLabels[lead.status] || lead.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {fDate ? format(fDate, "dd MMM yyyy") : "—"}
                    </TableCell>
                    <TableCell>
                      {isOverdue && <Badge variant="destructive" className="text-[10px]">Overdue</Badge>}
                      {isTodayDate && <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 text-[10px] border-0">Today</Badge>}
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
          <form onSubmit={(e) => { e.preventDefault(); reschedule.mutate(); }} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">New Follow-up Date *</Label>
              <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Note</Label>
              <Textarea value={rescheduleNote} onChange={(e) => setRescheduleNote(e.target.value)} rows={2} placeholder="Reason for rescheduling..." />
            </div>
            <Button type="submit" className="w-full" disabled={reschedule.isPending}>
              {reschedule.isPending ? "Saving..." : "Reschedule"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
