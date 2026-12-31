import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, ChevronLeft, ChevronRight, Flag, Trash2 } from "lucide-react";
import { ExcelImportExport } from "@/components/excel/ExcelImportExport";
import { format } from "date-fns";
import { logLeadStatusChange, softDeleteLead, logActivity } from "@/utils/adminHelpers";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

import { adminStageLabels as stageLabels, adminStageColors as stageColors } from "@/utils/leadStatusConstants";
import type { Database } from "@/integrations/supabase/types";

type LeadRow = Database["public"]["Tables"]["leads"]["Row"];
type LeadStatus = Database["public"]["Enums"]["lead_status"];

const PAGE_SIZE_OPTIONS = [20, 50, 100, 500] as const;

export default function AdminLeads() {
  const [search, setSearch] = useState("");

  const [stageFilter, setStageFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [leadSourceFilter, setLeadSourceFilter] = useState("all");
  const [uploadBatchFilter, setUploadBatchFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [selectedLead, setSelectedLead] = useState<LeadRow | null>(null);
  const [noteText, setNoteText] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const qc = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  

  const { data, isLoading } = useQuery({
    queryKey: ["admin-leads", search, stageFilter, sourceFilter, leadSourceFilter, uploadBatchFilter, page, pageSize],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .is("deleted_at", null)
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
      if (stageFilter !== "all") query = query.eq("lead_stage", stageFilter);
      if (sourceFilter !== "all") query = query.eq("source_page", sourceFilter);
      if (leadSourceFilter !== "all") query = query.eq("lead_source", leadSourceFilter);
      if (uploadBatchFilter !== "all") query = query.eq("upload_batch_name", uploadBatchFilter);

      const { data, count, error } = await query;
      if (error) throw error;
      return { leads: data || [], total: count || 0 };
    },
  });

  const { data: stageCounts } = useQuery({
    queryKey: ["admin-leads-stage-counts"],
    queryFn: async () => {
      let allLeads: { lead_stage: string | null; status: string; lead_source: string | null; upload_batch_name: string | null }[] = [];
      const batchSize = 1000;
      let from = 0;

      while (true) {
        const q = supabase
          .from("leads")
          .select("lead_stage, status, lead_source, upload_batch_name")
          .is("deleted_at", null)
          .range(from, from + batchSize - 1);

        const { data } = await q;
        if (!data || data.length === 0) break;

        allLeads = [...allLeads, ...data];
        if (data.length < batchSize) break;
        from += batchSize;
      }

      const counts: Record<string, number> = {};
      allLeads.forEach((l) => {
        const stage = l.lead_stage || l.status;
        counts[stage] = (counts[stage] || 0) + 1;
      });
      return counts;
    },
  });

  const { data: sourcesData } = useQuery({
    queryKey: ["lead-sources"],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("source_page")
        .is("deleted_at", null)
        .not("source_page", "is", null);

      const { data } = await query;
      const unique = [...new Set((data || []).map((d) => d.source_page).filter(Boolean))].sort();
      return unique as string[];
    },
  });

  const { data: leadSourcesData } = useQuery({
    queryKey: ["lead-sources-segregation"],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("lead_source")
        .is("deleted_at", null)
        .not("lead_source", "is", null);

      const { data } = await query;
      const unique = [...new Set((data || []).map((d) => d.lead_source).filter(Boolean))].sort();
      return unique as string[];
    },
  });

  const { data: uploadBatchesData } = useQuery({
    queryKey: ["lead-upload-batches"],
    queryFn: async () => {
      let query = supabase
        .from("leads")
        .select("upload_batch_name")
        .is("deleted_at", null)
        .not("upload_batch_name", "is", null);

      const { data } = await query;
      const unique = [...new Set((data || []).map((d) => d.upload_batch_name).filter(Boolean))].sort();
      return unique as string[];
    },
  });

  const { data: statusHistory } = useQuery({
    queryKey: ["lead-history", selectedLead?.id],
    queryFn: async () => {
      if (!selectedLead) return [];
      const { data } = await supabase
        .from("lead_status_history")
        .select("*")
        .eq("lead_id", selectedLead.id)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!selectedLead,
  });

  const updateStage = useMutation({
    mutationFn: async ({ id, oldStage, newStage }: { id: string; oldStage: string; newStage: string }) => {
      const { error } = await supabase.from("leads").update({ lead_stage: newStage, status: newStage as LeadStatus }).eq("id", id);
      if (error) throw error;
      await logLeadStatusChange(id, oldStage, newStage);
      await logActivity("status_change", "lead", id, { from: oldStage, to: newStage });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-leads"] }); qc.invalidateQueries({ queryKey: ["admin-leads-stage-counts"] }); },
  });

  const handleSoftDelete = async (id: string, name: string) => {
    if (!confirm(`Move lead "${name}" to trash?`)) return;
    const { error } = await softDeleteLead(id);
    if (!error) {
      await logActivity("delete", "lead", id, { name });
      toast({ title: "Lead moved to trash" });
      qc.invalidateQueries({ queryKey: ["admin-leads"] }); qc.invalidateQueries({ queryKey: ["admin-leads-stage-counts"] });
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Move ${selectedIds.size} leads to trash?`)) return;

    const ids = Array.from(selectedIds);
    let successCount = 0;
    for (const id of ids) {
      const { error } = await softDeleteLead(id);
      if (!error) {
        await logActivity("delete", "lead", id, { bulk: true });
        successCount++;
      }
    }
    setSelectedIds(new Set());
    toast({ title: `${successCount} leads moved to trash` });
    qc.invalidateQueries({ queryKey: ["admin-leads"] }); qc.invalidateQueries({ queryKey: ["admin-leads-stage-counts"] });
  };

  const handleSaveNotes = async () => {
    if (!selectedLead) return;
    await supabase.from("leads").update({ notes: noteText }).eq("id", selectedLead.id);
    toast({ title: "Notes saved" });
    qc.invalidateQueries({ queryKey: ["admin-leads"] });
  };

  const handleToggleReminder = async (id: string, current: boolean) => {
    await supabase.from("leads").update({ reminder_flag: !current }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-leads"] });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (!data?.leads) return;
    const allOnPage = data.leads.map((l) => l.id);
    const allSelected = allOnPage.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        allOnPage.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        allOnPage.forEach((id) => next.add(id));
        return next;
      });
    }
  };

  const totalPages = Math.ceil((data?.total || 0) / pageSize) || 1;
  const allOnPageSelected = data?.leads && data.leads.length > 0 && data.leads.every((l) => selectedIds.has(l.id));

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Lead Management</h1>
            <p className="text-sm text-muted-foreground">{data?.total || 0} active leads</p>
          </div>
          <ExcelImportExport
            tableType="leads"
            userId={user?.id}
            existingData={data?.leads}
            onImportComplete={() => { qc.invalidateQueries({ queryKey: ["admin-leads"] }); qc.invalidateQueries({ queryKey: ["admin-leads-stage-counts"] }); }}
            label="Leads"
          />
        </div>

        <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
          {Object.entries(stageLabels).map(([key, label]) => {
            const count = stageCounts?.[key] || 0;
            return (
              <Card key={key} className="cursor-pointer hover:border-primary" onClick={() => { setStageFilter(key); setPage(0); }}>
                <CardContent className="p-3 text-center">
                  <div className={`inline-block px-2 py-0.5 rounded text-xs font-medium mb-1 ${stageColors[key]}`}>{label}</div>
                  <p className="text-lg font-bold text-foreground">{count}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-3 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <span className="text-sm font-medium text-foreground">{selectedIds.size} leads selected</span>
            <Button variant="destructive" size="sm" onClick={handleBulkDelete}>
              <Trash2 className="h-4 w-4 mr-1" /> Delete Selected
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSelectedIds(new Set())}>Clear Selection</Button>
          </div>
        )}

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search name, email, phone..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
              </div>
              <Select value={stageFilter} onValueChange={(v) => { setStageFilter(v); setPage(0); }}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Stage" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stages</SelectItem>
                  {Object.entries(stageLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); setPage(0); }}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="Source" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {(sourcesData || []).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={leadSourceFilter} onValueChange={(v) => { setLeadSourceFilter(v); setPage(0); }}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="Lead Source" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Lead Sources</SelectItem>
                  {(leadSourcesData || []).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={uploadBatchFilter} onValueChange={(v) => { setUploadBatchFilter(v); setPage(0); }}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="Upload Batch" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Batches</SelectItem>
                  {(uploadBatchesData || []).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(0); }}>
                <SelectTrigger className="w-[120px]"><SelectValue placeholder="Per Page" /></SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map((s) => (
                    <SelectItem key={s} value={String(s)}>{`${s} / page`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]">
                    <Checkbox
                      checked={allOnPageSelected || false}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all"
                    />
                  </TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Lead Source</TableHead>
                  <TableHead>Upload Batch</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
                ) : data?.leads.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No leads found</TableCell></TableRow>
                ) : (
                  data?.leads.map((l) => (
                    <TableRow key={l.id} className={`cursor-pointer ${selectedIds.has(l.id) ? "bg-primary/5" : ""}`} onClick={() => { setSelectedLead(l); setNoteText(l.notes || ""); }}>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(l.id)}
                          onCheckedChange={() => toggleSelect(l.id)}
                          aria-label={`Select ${l.name}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        {l.name}
                        {l.reminder_flag && <Flag className="inline h-3 w-3 text-destructive ml-1" />}
                        {l.is_duplicate && <Badge variant="destructive" className="ml-1 text-[10px]">DUP</Badge>}

                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{l.email}</div>
                        <div className="text-xs text-muted-foreground">{l.phone}</div>
                      </TableCell>
                      <TableCell className="text-sm">{l.course_interest || "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.source_page || "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.lead_source || "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.upload_batch_name || "—"}</TableCell>
                      <TableCell>
                        <Select value={l.lead_stage || l.status} onValueChange={(v) => { updateStage.mutate({ id: l.id, oldStage: l.lead_stage || l.status, newStage: v }); }}>
                          <SelectTrigger className="h-7 text-xs w-[120px]" onClick={(e) => e.stopPropagation()}>
                            <Badge className={`${stageColors[l.lead_stage || l.status]} text-xs border-0`}>{stageLabels[l.lead_stage || l.status] || l.status}</Badge>
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(stageLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(new Date(l.created_at), "dd MMM yyyy")}</TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" onClick={() => handleToggleReminder(l.id, l.reminder_flag || false)}>
                          <Flag className={`h-4 w-4 ${l.reminder_flag ? "text-destructive fill-destructive" : "text-muted-foreground"}`} />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleSoftDelete(l.id, l.name)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-sm text-muted-foreground">
                {`Page ${page + 1} of ${totalPages}`}
              </p>
              {totalPages > 1 && (
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Lead: {selectedLead?.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div><span className="text-muted-foreground">Email:</span> {selectedLead?.email}</div>
              <div><span className="text-muted-foreground">Phone:</span> {selectedLead?.phone}</div>
              <div><span className="text-muted-foreground">Course:</span> {selectedLead?.course_interest}</div>
              <div><span className="text-muted-foreground">City:</span> {selectedLead?.city}</div>
              <div><span className="text-muted-foreground">Source:</span> {selectedLead?.source_page}</div>
              <div><span className="text-muted-foreground">Date:</span> {selectedLead && format(new Date(selectedLead.created_at), "dd MMM yyyy")}</div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Notes</label>
              <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={3} />
              <Button size="sm" onClick={handleSaveNotes}>Save Notes</Button>
            </div>
            {statusHistory && statusHistory.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Status History</h4>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {statusHistory.map((h) => (
                    <div key={h.id} className="text-xs flex items-center gap-2 py-1 border-b border-border">
                      <Badge className={`${stageColors[h.old_status || "new"]} text-[10px] border-0`}>{h.old_status || "—"}</Badge>
                      <span>→</span>
                      <Badge className={`${stageColors[h.new_status]} text-[10px] border-0`}>{h.new_status}</Badge>
                      <span className="text-muted-foreground ml-auto">{format(new Date(h.created_at), "dd MMM HH:mm")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

