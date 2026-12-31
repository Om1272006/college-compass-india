import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Send, Search, Users, CheckSquare, ArrowRight, Shield } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const selectClassName =
  "flex h-9 items-center rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring";

export default function LeadTransferPage() {
  const { user, hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = hasRole("super_admin") || hasRole("super_admin");

  const [search, setSearch] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());

  // Fetch all leads
  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["transfer-leads"],
    queryFn: async () => {
      // Fetch from both leads and erp_leads tables, merge by email/phone to show all
      const fetchAll = async (table: "leads" | "erp_leads") => {
        let all: any[] = [];
        let from = 0;
        const batchSize = 1000;
        while (true) {
          let q = supabase
            .from(table)
            .select("*")
            .order("created_at", { ascending: false })
            .range(from, from + batchSize - 1);
          if (table === "leads") q = q.is("deleted_at", null);
          const { data } = await q;
          if (!data || data.length === 0) break;
          all = [...all, ...data];
          if (data.length < batchSize) break;
          from += batchSize;
        }
        return all;
      };

      const [websiteLeads, erpLeads] = await Promise.all([
        fetchAll("leads"),
        fetchAll("erp_leads"),
      ]);

      // Use erp_leads as base, add any website leads not already in erp_leads (by email or phone)
      const erpEmails = new Set(erpLeads.map(l => l.email?.toLowerCase()).filter(Boolean));
      const erpPhones = new Set(erpLeads.map(l => l.phone).filter(Boolean));

      const missingLeads = websiteLeads.filter(l => {
        const emailMatch = l.email && erpEmails.has(l.email.toLowerCase());
        const phoneMatch = l.phone && erpPhones.has(l.phone);
        return !emailMatch && !phoneMatch;
      }).map(l => ({
        ...l,
        company: l.course_interest || l.company,
        source: l.source_page || l.source,
        _from_website: true,
      }));

      return [...erpLeads, ...missingLeads];
    },
    enabled: isAdmin,
  });

  // Fetch team members
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["team-members-transfer"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name");
      return data || [];
    },
    enabled: isAdmin,
  });

  const counselorMap = useMemo(() => {
    const map: Record<string, string> = {};
    teamMembers.forEach((m) => {
      map[m.user_id] = m.full_name || m.email || "Unknown";
    });
    return map;
  }, [teamMembers]);

  // Filter leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const matchSearch =
        !search ||
        l.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.phone?.includes(search) ||
        l.email?.toLowerCase().includes(search.toLowerCase());
      const matchFrom = !filterFrom || (filterFrom === "__unassigned__" ? !l.assigned_to : l.assigned_to === filterFrom);
      return matchSearch && matchFrom;
    });
  }, [leads, search, filterFrom]);

  // Unique counselors who have leads
  const counselorsWithLeads = useMemo(() => {
    const ids = new Set(leads.map((l) => l.assigned_to).filter(Boolean));
    return Array.from(ids).map((id) => ({ id: id as string, name: counselorMap[id as string] || "Unknown" }));
  }, [leads, counselorMap]);

  // Bulk transfer
  const transferMutation = useMutation({
    mutationFn: async ({ leadIds, newCounselorId }: { leadIds: string[]; newCounselorId: string }) => {
      for (const leadId of leadIds) {
        const lead = leads.find(l => l.id === leadId);
        
        // If lead is from website-only (not in erp_leads), sync it first
        if (lead?._from_website) {
          const { data: inserted } = await supabase.from("erp_leads").insert({
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            company: lead.course_interest || lead.company,
            source: lead.source_page || lead.source,
            status: "new",
            assigned_to: newCounselorId,
            notes: lead.notes,
          }).select("id").single();
          
          // Also update the website leads table
          await supabase.from("leads").update({ assigned_to: newCounselorId }).eq("id", leadId);
          continue;
        }

        const { error } = await supabase
          .from("erp_leads")
          .update({ assigned_to: newCounselorId, updated_at: new Date().toISOString() })
          .eq("id", leadId);
        if (error) throw error;

        // Also update in leads table if exists
        if (lead?.email) {
          await supabase.from("leads").update({ assigned_to: newCounselorId }).eq("email", lead.email);
        }

        await supabase.from("lead_timeline").insert({
          lead_id: leadId,
          user_id: user?.id!,
          action_type: "transferred",
          notes: `Transferred to ${counselorMap[newCounselorId] || "counselor"}`,
          new_value: newCounselorId,
        });
      }

      await supabase.from("admin_notifications").insert({
        title: `${leadIds.length} Leads Transferred to You`,
        message: `Admin transferred ${leadIds.length} leads to you.`,
        type: "assignment",
        module: "lead_transfer",
        user_id: newCounselorId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transfer-leads"] });
      toast({ title: `${selectedLeads.size} leads transferred successfully ✅` });
      setSelectedLeads(new Set());
      setTransferTo("");
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const toggleSelect = (id: string) => {
    setSelectedLeads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedLeads.size === filteredLeads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(filteredLeads.map((l) => l.id)));
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-64 gap-2">
        <Shield className="h-8 w-8 text-muted-foreground" />
        <p className="text-muted-foreground">Admin access required.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Send className="h-6 w-6 text-primary" /> Lead Transfer
        </h1>
        <p className="text-sm text-muted-foreground">
          Select leads and transfer them to any team member
        </p>
      </div>

      {/* Transfer Action Bar */}
      <Card className="p-5 border-0 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">
              {selectedLeads.size > 0 ? `${selectedLeads.size} leads selected` : "Select leads below"}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-1">
            <ArrowRight className="h-4 w-4 text-muted-foreground hidden sm:block" />
            <select
              className={selectClassName + " w-full sm:w-[250px]"}
              value={transferTo}
              onChange={(e) => setTransferTo(e.target.value)}
            >
              <option value="">Transfer to user...</option>
              {teamMembers.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name || m.email}
                </option>
              ))}
            </select>
            <Button
              disabled={selectedLeads.size === 0 || !transferTo || transferMutation.isPending}
              onClick={() => transferMutation.mutate({ leadIds: Array.from(selectedLeads), newCounselorId: transferTo })}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              {transferMutation.isPending ? "Transferring..." : "Transfer"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <Card className="p-4 border-0 shadow-sm">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, phone, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-9"
            />
          </div>
          <select
            className={selectClassName}
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
          >
            <option value="">All Counselors</option>
            <option value="__unassigned__">Unassigned</option>
            {counselorsWithLeads.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {(search || filterFrom) && (
            <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setFilterFrom(""); }}>
              Clear
            </Button>
          )}
          <span className="text-xs text-muted-foreground ml-auto">
            {filteredLeads.length} leads
          </span>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase">Total Leads</p>
          <p className="text-2xl font-bold text-foreground">{leads.length}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase">Assigned</p>
          <p className="text-2xl font-bold text-foreground">{leads.filter((l) => l.assigned_to).length}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase">Unassigned</p>
          <p className="text-2xl font-bold text-foreground">{leads.filter((l) => !l.assigned_to).length}</p>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase">Selected</p>
          <p className="text-2xl font-bold text-primary">{selectedLeads.size}</p>
        </Card>
      </div>

      {/* Table */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[40px]">
                  <Checkbox
                    checked={filteredLeads.length > 0 && selectedLeads.size === filteredLeads.length}
                    onCheckedChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead className="hidden lg:table-cell">Course</TableHead>
                <TableHead>Current Counselor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">Loading...</TableCell>
                </TableRow>
              ) : filteredLeads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">No leads found.</TableCell>
                </TableRow>
              ) : (
                filteredLeads.map((lead) => (
                  <TableRow
                    key={lead.id}
                    className={`hover:bg-muted/30 cursor-pointer ${selectedLeads.has(lead.id) ? "bg-primary/5" : ""}`}
                    onClick={() => toggleSelect(lead.id)}
                  >
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedLeads.has(lead.id)}
                        onCheckedChange={() => toggleSelect(lead.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium text-sm">{lead.name}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{lead.phone || "—"}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{lead.email || "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {lead.company ? <Badge variant="outline" className="text-xs">{lead.company}</Badge> : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">
                          {lead.assigned_to ? (counselorMap[lead.assigned_to] || "Unknown") : "Unassigned"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs capitalize">
                        {lead.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {format(new Date(lead.created_at), "dd MMM yyyy")}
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
