import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Users, Search, Download, RefreshCw, Filter, ArrowUpDown, UserCheck, Clock,
  ChevronLeft, ChevronRight, CheckSquare, Send,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";

const PAGE_SIZE = 15;

const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  contacted: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  interested: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  follow_up: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  converted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  not_interested: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const selectClassName =
  "flex h-9 items-center rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring";

export default function LeadAssignmentDashboard() {
  const { user, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const [search, setSearch] = useState("");
  const [filterCounselor, setFilterCounselor] = useState("");
  const [filterCourse, setFilterCourse] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(0);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [reassignTo, setReassignTo] = useState("");
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [bulkTransferTo, setBulkTransferTo] = useState("");

  // Fetch leads
  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["assignment-leads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("erp_leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch team members for counselor names
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["team-members-assignment"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name");
      return data || [];
    },
  });

  const counselorMap = useMemo(() => {
    const map: Record<string, string> = {};
    teamMembers.forEach((m) => {
      map[m.user_id] = m.full_name || m.email || "Unknown";
    });
    return map;
  }, [teamMembers]);

  // Determine assignment rule type for display
  const getAssignmentRule = (lead: any) => {
    const courseRules = JSON.parse(localStorage.getItem("crm_course_rules") || "[]");
    const mode = localStorage.getItem("crm_assignment_mode") || "round_robin";
    const courseRule = courseRules.find((r: any) => r.course === lead.company && r.counselorId === lead.assigned_to);
    if (courseRule) return "Course Based";
    if (mode === "round_robin") return "Round Robin";
    return "Manual";
  };

  // Filter leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const matchSearch =
        !search ||
        l.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.phone?.includes(search) ||
        l.email?.toLowerCase().includes(search.toLowerCase());
      const matchCounselor = !filterCounselor || l.assigned_to === filterCounselor;
      const matchCourse = !filterCourse || l.company === filterCourse;
      const matchStatus = !filterStatus || l.status === filterStatus;
      return matchSearch && matchCounselor && matchCourse && matchStatus;
    });
  }, [leads, search, filterCounselor, filterCourse, filterStatus]);

  const pagedLeads = filteredLeads.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filteredLeads.length / PAGE_SIZE);

  // Get unique courses from leads
  const uniqueCourses = useMemo(() => {
    const courses = new Set(leads.map((l) => l.company).filter(Boolean));
    return Array.from(courses).sort();
  }, [leads]);

  // Unique counselors
  const uniqueCounselors = useMemo(() => {
    const ids = new Set(leads.map((l) => l.assigned_to).filter(Boolean));
    return Array.from(ids).map((id) => ({ id, name: counselorMap[id as string] || "Unknown" }));
  }, [leads, counselorMap]);

  // Reassign mutation
  const reassignMutation = useMutation({
    mutationFn: async ({ leadId, newCounselorId }: { leadId: string; newCounselorId: string }) => {
      const { error } = await supabase
        .from("erp_leads")
        .update({ assigned_to: newCounselorId, updated_at: new Date().toISOString() })
        .eq("id", leadId);
      if (error) throw error;

      // Log the reassignment
      await supabase.from("lead_timeline").insert({
        lead_id: leadId,
        user_id: user?.id!,
        action_type: "reassigned",
        notes: `Manually reassigned to ${counselorMap[newCounselorId] || "counselor"}`,
        old_value: reassigning ? (leads.find((l) => l.id === leadId)?.assigned_to || "") : "",
        new_value: newCounselorId,
      });

      // Notify counselor
      await supabase.from("admin_notifications").insert({
        title: "Lead Reassigned to You",
        message: `A lead has been manually reassigned to you by admin.`,
        type: "assignment",
        module: "lead_assignment",
        record_id: leadId,
        user_id: newCounselorId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assignment-leads"] });
      toast({ title: "Lead reassigned ✅" });
      setReassigning(null);
      setReassignTo("");
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  // Bulk transfer mutation
  const bulkTransferMutation = useMutation({
    mutationFn: async ({ leadIds, newCounselorId }: { leadIds: string[]; newCounselorId: string }) => {
      for (const leadId of leadIds) {
        const { error } = await supabase
          .from("erp_leads")
          .update({ assigned_to: newCounselorId, updated_at: new Date().toISOString() })
          .eq("id", leadId);
        if (error) throw error;

        await supabase.from("lead_timeline").insert({
          lead_id: leadId,
          user_id: user?.id!,
          action_type: "reassigned",
          notes: `Bulk transferred to ${counselorMap[newCounselorId] || "counselor"}`,
          new_value: newCounselorId,
        });
      }

      await supabase.from("admin_notifications").insert({
        title: `${leadIds.length} Leads Transferred`,
        message: `${leadIds.length} leads have been bulk transferred to you.`,
        type: "assignment",
        module: "lead_assignment",
        user_id: newCounselorId,
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["assignment-leads"] });
      toast({ title: `${selectedLeads.size} leads transferred ✅` });
      setSelectedLeads(new Set());
      setBulkTransferTo("");
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const toggleSelectLead = (id: string) => {
    setSelectedLeads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedLeads.size === pagedLeads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(pagedLeads.map((l) => l.id)));
    }
  };

  // Lead ID generation
  const getLeadId = (idx: number) => `AV${1001 + idx}`;

  // Stats
  const stats = useMemo(() => {
    const total = leads.length;
    const assigned = leads.filter((l) => l.assigned_to).length;
    const unassigned = total - assigned;
    const converted = leads.filter((l) => l.status === "converted").length;
    return { total, assigned, unassigned, converted };
  }, [leads]);

  // Export to CSV
  const exportCSV = () => {
    const headers = ["Lead ID", "Name", "Phone", "Email", "Course", "Source", "Counselor", "Rule", "Status", "Created"];
    const rows = filteredLeads.map((l, i) => [
      getLeadId(i),
      l.name,
      l.phone || "",
      l.email || "",
      l.company || "",
      l.source || "",
      counselorMap[l.assigned_to || ""] || "Unassigned",
      getAssignmentRule(l),
      l.status,
      format(new Date(l.created_at), "yyyy-MM-dd HH:mm"),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lead-assignments-${format(new Date(), "yyyyMMdd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Lead index map for consistent IDs
  const leadIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach((l, i) => { map[l.id] = i; });
    return map;
  }, [leads]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Lead Assignment Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">Track and manage lead assignments to counselors</p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCSV} className="gap-2">
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Leads</p>
          <p className="text-2xl font-bold text-foreground">{stats.total}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Assigned</p>
          <p className="text-2xl font-bold text-green-600">{stats.assigned}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Unassigned</p>
          <p className="text-2xl font-bold text-orange-600">{stats.unassigned}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Converted</p>
          <p className="text-2xl font-bold text-primary">{stats.converted}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 border-0 shadow-sm">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, phone, email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="pl-10 h-9"
            />
          </div>

          <select
            className={selectClassName}
            value={filterCounselor}
            onChange={(e) => { setFilterCounselor(e.target.value); setPage(0); }}
          >
            <option value="">All Counselors</option>
            {uniqueCounselors.map((c) => (
              <option key={c.id} value={c.id as string}>{c.name}</option>
            ))}
          </select>

          <select
            className={selectClassName}
            value={filterCourse}
            onChange={(e) => { setFilterCourse(e.target.value); setPage(0); }}
          >
            <option value="">All Courses</option>
            {uniqueCourses.map((c) => (
              <option key={c as string} value={c as string}>{c as string}</option>
            ))}
          </select>

          <select
            className={selectClassName}
            value={filterStatus}
            onChange={(e) => { setFilterStatus(e.target.value); setPage(0); }}
          >
            <option value="">All Statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="interested">Interested</option>
            <option value="follow_up">Follow-up</option>
            <option value="converted">Converted</option>
            <option value="not_interested">Not Interested</option>
          </select>

          {(search || filterCounselor || filterCourse || filterStatus) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setSearch(""); setFilterCounselor(""); setFilterCourse(""); setFilterStatus(""); setPage(0); }}
            >
              Clear
            </Button>
          )}
        </div>
      </Card>

      {/* Bulk Action Bar */}
      {isErpAdmin && selectedLeads.size > 0 && (
        <Card className="p-4 border-0 shadow-sm bg-primary/5">
          <div className="flex items-center gap-3 flex-wrap">
            <CheckSquare className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">{selectedLeads.size} leads selected</span>
            <select
              className={selectClassName + " w-[200px]"}
              value={bulkTransferTo}
              onChange={(e) => setBulkTransferTo(e.target.value)}
            >
              <option value="">Transfer to...</option>
              {teamMembers.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name || m.email}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!bulkTransferTo || bulkTransferMutation.isPending}
              onClick={() => bulkTransferMutation.mutate({ leadIds: Array.from(selectedLeads), newCounselorId: bulkTransferTo })}
              className="gap-1"
            >
              <Send className="h-3.5 w-3.5" />
              {bulkTransferMutation.isPending ? "Transferring..." : "Transfer"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedLeads(new Set())}>
              Clear Selection
            </Button>
          </div>
        </Card>
      )}

      {/* Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                {isErpAdmin && (
                  <TableHead className="w-[40px]">
                    <Checkbox
                      checked={pagedLeads.length > 0 && selectedLeads.size === pagedLeads.length}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                )}
                <TableHead className="w-[90px]">Lead ID</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead className="hidden lg:table-cell">Course</TableHead>
                <TableHead>Counselor</TableHead>
                <TableHead className="hidden lg:table-cell">Rule</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                {isErpAdmin && <TableHead className="w-[100px]">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={isErpAdmin ? 11 : 9} className="text-center py-12 text-muted-foreground">
                    Loading leads...
                  </TableCell>
                </TableRow>
              ) : pagedLeads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isErpAdmin ? 11 : 9} className="text-center py-12 text-muted-foreground">
                    No leads found matching filters.
                  </TableCell>
                </TableRow>
              ) : (
                pagedLeads.map((lead) => {
                  const globalIdx = leadIndexMap[lead.id] ?? 0;
                  return (
                    <TableRow key={lead.id} className={`hover:bg-muted/30 ${selectedLeads.has(lead.id) ? "bg-primary/5" : ""}`}>
                      {isErpAdmin && (
                        <TableCell>
                          <Checkbox
                            checked={selectedLeads.has(lead.id)}
                            onCheckedChange={() => toggleSelectLead(lead.id)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-mono text-xs font-bold text-primary">
                        {getLeadId(globalIdx)}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm text-foreground">{lead.name}</p>
                          <p className="text-xs text-muted-foreground md:hidden">{lead.phone}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">{lead.phone || "-"}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {lead.company ? (
                          <Badge variant="outline" className="text-xs">{lead.company}</Badge>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        {reassigning === lead.id ? (
                          <div className="flex items-center gap-2">
                            <select
                              className={selectClassName + " w-[140px]"}
                              value={reassignTo}
                              onChange={(e) => setReassignTo(e.target.value)}
                            >
                              <option value="">Select</option>
                              {teamMembers.map((m) => (
                                <option key={m.user_id} value={m.user_id}>
                                  {m.full_name || m.email}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 text-xs"
                              disabled={!reassignTo}
                              onClick={() => reassignMutation.mutate({ leadId: lead.id, newCounselorId: reassignTo })}
                            >
                              ✓
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs"
                              onClick={() => { setReassigning(null); setReassignTo(""); }}
                            >
                              ✕
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-sm">
                              {lead.assigned_to ? (counselorMap[lead.assigned_to] || "Unknown") : "Unassigned"}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Badge variant="secondary" className="text-xs">
                          {getAssignmentRule(lead)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[lead.status] || "bg-muted text-muted-foreground"}`}>
                          {lead.status.replace("_", " ")}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                        {format(new Date(lead.created_at), "dd MMM yyyy")}
                      </TableCell>
                      {isErpAdmin && (
                        <TableCell>
                          {reassigning !== lead.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => { setReassigning(lead.id); setReassignTo(lead.assigned_to || ""); }}
                            >
                              <RefreshCw className="h-3 w-3" /> Reassign
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Showing {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, filteredLeads.length)} of {filteredLeads.length}
            </p>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
