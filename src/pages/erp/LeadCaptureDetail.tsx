import { useParams, useNavigate } from "react-router-dom";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft, Phone, Mail, BookOpen, Globe, Calendar,
  MessageSquare, Clock, User, Edit, Save, PhoneCall, Hash,
  Activity, UserCheck, FileText, AlertCircle, Upload, Trash2,
  GraduationCap, Eye, Download, File
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useState, useRef } from "react";

import { erpStatusLabels as statusLabels, erpStatusColors as statusColors } from "@/utils/leadStatusConstants";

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
  const [noteText, setNoteText] = useState("");
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [collegeEdit, setCollegeEdit] = useState("");
  const [editingCollege, setEditingCollege] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [callForm, setCallForm] = useState({
    duration_min: "0", duration_sec: "0", outcome: "answered" as string, notes: "",
  });

  // Fetch lead
  const { data: lead, isLoading } = useQuery({
    queryKey: ["lead-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("erp_leads").select("*").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch all call history with caller profiles
  const { data: callHistory } = useQuery({
    queryKey: ["lead-calls", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_call_logs")
        .select("*")
        .eq("lead_id", id!)
        .order("created_at", { ascending: false });
      if (!data || data.length === 0) return [];
      const userIds = [...new Set(data.map(c => c.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, display_name")
        .in("user_id", userIds);
      const profileMap: Record<string, any> = {};
      profiles?.forEach(p => { profileMap[p.user_id] = p; });
      return data.map(call => ({
        ...call,
        caller_name: profileMap[call.user_id]?.full_name || profileMap[call.user_id]?.display_name || profileMap[call.user_id]?.email || "Unknown",
      }));
    },
    enabled: !!id,
  });

  // Fetch timeline with user profiles
  const { data: timeline } = useQuery({
    queryKey: ["lead-timeline-detail", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("lead_timeline")
        .select("*")
        .eq("lead_id", id!)
        .order("created_at", { ascending: false });
      if (!data || data.length === 0) return [];
      const userIds = [...new Set(data.filter(t => t.user_id).map(t => t.user_id!))];
      const { data: profiles } = userIds.length > 0
        ? await supabase.from("profiles").select("user_id, full_name, email, display_name").in("user_id", userIds)
        : { data: [] };
      const profileMap: Record<string, any> = {};
      profiles?.forEach(p => { profileMap[p.user_id] = p; });
      return data.map(entry => ({
        ...entry,
        user_name: entry.user_id ? (profileMap[entry.user_id]?.full_name || profileMap[entry.user_id]?.display_name || profileMap[entry.user_id]?.email || "Unknown") : "System",
      }));
    },
    enabled: !!id,
  });

  // Fetch assigned counselor
  const { data: counselor } = useQuery({
    queryKey: ["lead-counselor", lead?.assigned_to],
    queryFn: async () => {
      if (!lead?.assigned_to) return null;
      const { data } = await supabase.from("profiles").select("*").eq("user_id", lead.assigned_to).single();
      return data;
    },
    enabled: !!lead?.assigned_to,
  });

  // Fetch created by user
  const { data: createdByUser } = useQuery({
    queryKey: ["lead-created-by", lead?.created_by],
    queryFn: async () => {
      if (!lead?.created_by) return null;
      const { data } = await supabase.from("profiles").select("*").eq("user_id", lead.created_by).single();
      return data;
    },
    enabled: !!lead?.created_by,
  });

  // Fetch lead documents
  const { data: documents } = useQuery({
    queryKey: ["lead-documents", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("lead_documents" as any)
        .select("*")
        .eq("lead_id", id!)
        .order("created_at", { ascending: false });
      return (data as any[]) || [];
    },
    enabled: !!id,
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
      if (!noteText.trim()) throw new Error("Please enter a remark");
      const timestamp = format(new Date(), "dd MMM yyyy, h:mm a");
      const newEntry = `[${timestamp}] ${noteText.trim()}`;
      const updatedNotes = lead?.notes
        ? `${newEntry}\n---\n${lead.notes}`
        : newEntry;
      await supabase.from("erp_leads").update({
        notes: updatedNotes,
        last_note_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      }).eq("id", id!);
      await supabase.from("lead_timeline").insert({
        lead_id: id!,
        user_id: user?.id!,
        action_type: "note_added",
        notes: noteText.trim(),
      });
    },
    onSuccess: () => {
      setNoteText("");
      queryClient.invalidateQueries({ queryKey: ["lead-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline-detail", id] });
      toast({ title: "Remark added successfully" });
    },
    onError: (err: any) => {
      toast({ title: err.message || "Error saving remark", variant: "destructive" });
    },
  });

  const updateCollege = useMutation({
    mutationFn: async (college: string) => {
      await supabase.from("erp_leads").update({
        college: college as any,
        last_activity_at: new Date().toISOString(),
      } as any).eq("id", id!);
      await supabase.from("lead_timeline").insert({
        lead_id: id!,
        user_id: user?.id!,
        action_type: "college_updated",
        new_value: college,
        old_value: (lead as any)?.college || "",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["lead-timeline-detail", id] });
      setEditingCollege(false);
      toast({ title: "College updated" });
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

  // Upload document
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        const fileExt = file.name.split(".").pop();
        const filePath = `${id}/${Date.now()}_${file.name}`;

        const { error: uploadError } = await supabase.storage
          .from("lead-documents")
          .upload(filePath, file);

        if (uploadError) {
          toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
          continue;
        }

        const { data: urlData } = supabase.storage
          .from("lead-documents")
          .getPublicUrl(filePath);

        await supabase.from("lead_documents" as any).insert({
          lead_id: id!,
          file_name: file.name,
          file_url: urlData.publicUrl,
          file_type: file.type || fileExt,
          file_size: file.size,
          uploaded_by: user?.id!,
        } as any);
      }

      queryClient.invalidateQueries({ queryKey: ["lead-documents", id] });
      toast({ title: "Documents uploaded successfully" });
    } catch (err) {
      toast({ title: "Upload error", variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const deleteDocument = async (doc: any) => {
    // Extract path from URL
    const pathMatch = doc.file_url?.split("/lead-documents/");
    if (pathMatch?.[1]) {
      await supabase.storage.from("lead-documents").remove([decodeURIComponent(pathMatch[1])]);
    }
    await supabase.from("lead_documents" as any).delete().eq("id", doc.id);
    queryClient.invalidateQueries({ queryKey: ["lead-documents", id] });
    toast({ title: "Document deleted" });
  };

  const extractCollegeFromNotes = (notes: string | null) => {
    if (!notes) return null;
    const match = notes.match(/College:\s*(.+?)(?:\n|$)/i);
    return match ? match[1].trim() : null;
  };

  const getFileIcon = (fileType: string) => {
    if (fileType?.includes("image")) return "🖼️";
    if (fileType?.includes("pdf")) return "📄";
    if (fileType?.includes("word") || fileType?.includes("doc")) return "📝";
    if (fileType?.includes("sheet") || fileType?.includes("excel") || fileType?.includes("csv")) return "📊";
    return "📎";
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (isLoading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading...</div>;
  if (!lead) return <div className="text-center py-20 text-muted-foreground">Lead not found</div>;

  const collegeName = (lead as any)?.college || extractCollegeFromNotes(lead.notes);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-foreground">{lead.name}</h1>
              <Badge className={`${statusColors[lead.status]} border-0`}>
                {statusLabels[lead.status] || lead.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Created {format(new Date(lead.created_at), "dd MMM yyyy, h:mm a")}
              {createdByUser && <> by <span className="font-medium text-foreground">{createdByUser.full_name || createdByUser.email}</span></>}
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
        {/* LEFT: Lead Info Cards */}
        <div className="lg:col-span-1 space-y-4">
          {/* Student Details */}
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-primary" /> Student Details
            </h3>
            <div className="space-y-3">
              <InfoRow icon={<User className="h-4 w-4" />} label="Name" value={lead.name} />
              <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone" value={lead.phone || "—"} isLink={!!lead.phone} href={`tel:${lead.phone}`} />
              <InfoRow icon={<Mail className="h-4 w-4" />} label="Email" value={lead.email || "—"} />
              <InfoRow icon={<BookOpen className="h-4 w-4" />} label="Course" value={lead.company || "—"} />
              <InfoRow icon={<Globe className="h-4 w-4" />} label="Source" value={sourceLabels[lead.source || ""] || lead.source || "—"} />
              <InfoRow icon={<Calendar className="h-4 w-4" />} label="Created" value={format(new Date(lead.created_at), "dd MMM yyyy, h:mm a")} />
              {lead.follow_up_date && (
                <InfoRow icon={<Clock className="h-4 w-4" />} label="Follow-up" value={format(new Date(lead.follow_up_date), "dd MMM yyyy, h:mm a")} />
              )}
            </div>
          </Card>

          {/* College / Admission */}
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary" /> College / Admission
            </h3>
            {editingCollege ? (
              <div className="space-y-2">
                <Input
                  value={collegeEdit}
                  onChange={(e) => setCollegeEdit(e.target.value)}
                  placeholder="Enter college name..."
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => updateCollege.mutate(collegeEdit)} disabled={updateCollege.isPending}>
                    <Save className="h-3.5 w-3.5 mr-1" /> Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditingCollege(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  {collegeName ? (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-xs text-muted-foreground">Admission In</p>
                      <p className="text-sm font-semibold text-foreground">{collegeName}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No college assigned yet</p>
                  )}
                </div>
                <Button size="sm" variant="ghost" onClick={() => { setCollegeEdit(collegeName || ""); setEditingCollege(true); }}>
                  <Edit className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </Card>

          {/* Status */}
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" /> Lead Status
            </h3>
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

          {/* Quick Stats */}
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
              <Hash className="h-4 w-4 text-primary" /> Quick Stats
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <StatBox label="Total Calls" value={String(lead.call_count || 0)} />
              <StatBox label="Last Call" value={lead.last_call_at ? format(new Date(lead.last_call_at), "dd MMM") : "—"} />
              <StatBox label="Last Activity" value={lead.last_activity_at ? format(new Date(lead.last_activity_at), "dd MMM") : "—"} />
              <StatBox label="Documents" value={String(documents?.length || 0)} />
            </div>
          </Card>

          {/* Assignment */}
          <Card className="p-5 border-0 shadow-sm">
            <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" /> Assignment
            </h3>
            {counselor ? (
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Assigned Counselor</p>
                <p className="text-sm font-medium text-foreground">{counselor.full_name || counselor.display_name || counselor.email}</p>
                {counselor.phone && <p className="text-xs text-muted-foreground">{counselor.phone}</p>}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-destructive/10 text-center">
                <AlertCircle className="h-5 w-5 mx-auto mb-1 text-destructive" />
                <p className="text-sm text-destructive font-medium">Not Assigned</p>
              </div>
            )}
            {createdByUser && (
              <div className="mt-3 p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Created By</p>
                <p className="text-sm font-medium text-foreground">{createdByUser.full_name || createdByUser.display_name || createdByUser.email}</p>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT: Tabs */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="calls">
            <TabsList className="w-full">
              <TabsTrigger value="calls" className="flex-1">Calls ({callHistory?.length || 0})</TabsTrigger>
              <TabsTrigger value="documents" className="flex-1">Documents ({documents?.length || 0})</TabsTrigger>
              <TabsTrigger value="notes" className="flex-1">Notes</TabsTrigger>
              <TabsTrigger value="timeline" className="flex-1">Timeline</TabsTrigger>
            </TabsList>

            {/* Call History Tab */}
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
                  <ScrollArea className="max-h-[600px]">
                    <div className="space-y-3">
                      {callHistory?.map((call: any) => (
                        <div key={call.id} className="p-4 rounded-lg bg-muted/50 border border-border/50">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                                <Phone className="h-3.5 w-3.5 text-primary" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-foreground">{call.caller_name}</p>
                                <p className="text-[10px] text-muted-foreground">Counselor</p>
                              </div>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(call.created_at), "dd MMM yyyy, h:mm a")}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-2">
                            <Badge variant="outline" className="text-xs capitalize">{call.outcome.replace(/_/g, " ")}</Badge>
                            <span className="text-xs text-muted-foreground">
                              Duration: {call.duration_minutes || 0}m {call.duration_seconds || 0}s
                            </span>
                          </div>
                          {call.notes && (
                            <div className="mt-2 p-2 rounded bg-background text-sm text-foreground border border-border/30">
                              <p className="text-xs text-muted-foreground mb-0.5 font-medium">Remark:</p>
                              {call.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </Card>
            </TabsContent>

            {/* Documents Tab */}
            <TabsContent value="documents" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-medium text-foreground">Uploaded Documents</h4>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={handleFileUpload}
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.xls,.xlsx,.csv"
                    />
                    <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                      <Upload className="h-4 w-4 mr-1" />
                      {uploading ? "Uploading..." : "Upload Document"}
                    </Button>
                  </div>
                </div>

                {!documents || documents.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-medium">No documents uploaded yet</p>
                    <p className="text-xs mt-1">Upload Aadhar, Marksheet, Photo, or any relevant documents</p>
                    <Button size="sm" variant="outline" className="mt-4" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="h-4 w-4 mr-1" /> Upload First Document
                    </Button>
                  </div>
                ) : (
                  <ScrollArea className="max-h-[500px]">
                    <div className="space-y-2">
                      {documents.map((doc: any) => (
                        <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border/50 hover:bg-muted/80 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl shrink-0">{getFileIcon(doc.file_type)}</span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{doc.file_name}</p>
                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                <span>{formatFileSize(doc.file_size)}</span>
                                <span>•</span>
                                <span>{format(new Date(doc.created_at), "dd MMM yyyy, h:mm a")}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                              <a href={doc.file_url} target="_blank" rel="noopener noreferrer">
                                <Eye className="h-4 w-4" />
                              </a>
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
                              <a href={doc.file_url} download={doc.file_name}>
                                <Download className="h-4 w-4" />
                              </a>
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteDocument(doc)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </Card>
            </TabsContent>

            {/* Notes Tab */}
            <TabsContent value="notes" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                <h4 className="text-sm font-medium text-foreground mb-3">Add New Remark</h4>
                <Textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={3}
                  placeholder="Type your remark here..."
                  className="mb-3"
                />
                <Button size="sm" onClick={() => saveNotes.mutate()} disabled={saveNotes.isPending || !noteText.trim()}>
                  <Save className="h-4 w-4 mr-1" /> {saveNotes.isPending ? "Saving..." : "Add Remark"}
                </Button>

                <Separator className="my-4" />
                <h4 className="text-sm font-medium text-foreground mb-3">Remark History</h4>
                {lead.notes ? (
                  <ScrollArea className="max-h-[400px]">
                    <div className="space-y-2">
                      {lead.notes.split("\n---\n").map((entry, idx) => (
                        <div key={idx} className="p-3 rounded-lg bg-muted/50 border border-border/50 text-sm text-foreground whitespace-pre-wrap">
                          {entry}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">No remarks added yet.</p>
                )}
              </Card>
            </TabsContent>

            {/* Timeline Tab */}
            <TabsContent value="timeline" className="mt-4">
              <Card className="p-5 border-0 shadow-sm">
                {timeline?.length === 0 ? (
                  <p className="text-center py-8 text-sm text-muted-foreground">No activity yet</p>
                ) : (
                  <ScrollArea className="max-h-[600px]">
                    <div className="relative">
                      <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
                      <div className="space-y-4">
                        {timeline?.map((entry: any) => (
                          <div key={entry.id} className="flex gap-4 relative">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center z-10 shrink-0">
                              {entry.action_type === "call_logged" ? (
                                <Phone className="h-3.5 w-3.5 text-primary" />
                              ) : entry.action_type === "status_changed" ? (
                                <Edit className="h-3.5 w-3.5 text-primary" />
                              ) : entry.action_type === "note_added" ? (
                                <MessageSquare className="h-3.5 w-3.5 text-primary" />
                              ) : entry.action_type === "college_updated" ? (
                                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <Clock className="h-3.5 w-3.5 text-primary" />
                              )}
                            </div>
                            <div className="flex-1 pb-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-medium text-foreground capitalize">
                                  {entry.action_type.replace(/_/g, " ")}
                                </p>
                                <span className="text-xs text-muted-foreground">by</span>
                                <span className="text-xs font-medium text-primary">{entry.user_name}</span>
                              </div>
                              {entry.new_value && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {entry.old_value && <><span>{statusLabels[entry.old_value] || entry.old_value}</span> → </>}
                                  <span className="font-medium">{statusLabels[entry.new_value] || entry.new_value}</span>
                                </p>
                              )}
                              {entry.notes && <p className="text-xs text-muted-foreground mt-1 bg-muted/50 p-2 rounded">{entry.notes}</p>}
                              <p className="text-[10px] text-muted-foreground/60 mt-1">
                                {format(new Date(entry.created_at), "dd MMM yyyy, h:mm a")}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </ScrollArea>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Log Call Dialog */}
      <Dialog open={callDialogOpen} onOpenChange={setCallDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Log Call — {lead.name}</DialogTitle></DialogHeader>
          <div className="mb-3 p-3 rounded-lg bg-muted text-sm space-y-1">
            <p><span className="text-muted-foreground">Phone:</span> <a href={`tel:${lead.phone}`} className="text-primary">{lead.phone || "N/A"}</a></p>
            <p><span className="text-muted-foreground">Course:</span> {lead.company || "N/A"}</p>
            <p><span className="text-muted-foreground">College:</span> {collegeName || "N/A"}</p>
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
                    <SelectItem value="answered">Connected / Answered</SelectItem>
                    <SelectItem value="no_answer">No Answer</SelectItem>
                    <SelectItem value="busy">Busy / Switch Off</SelectItem>
                    <SelectItem value="voicemail">No Service / Voicemail</SelectItem>
                    <SelectItem value="wrong_number">Wrong Number</SelectItem>
                    <SelectItem value="callback_requested">Callback Requested</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Call Notes / Remarks</Label>
              <Textarea value={callForm.notes} onChange={(e) => setCallForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="What was discussed? Any remark?" />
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

// Helper components
function InfoRow({ icon, label, value, isLink, href }: { icon: React.ReactNode; label: string; value: string; isLink?: boolean; href?: string }) {
  return (
    <div className="flex items-start gap-3 text-sm">
      <span className="text-muted-foreground mt-0.5">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
        {isLink ? (
          <a href={href} className="text-primary hover:underline font-medium">{value}</a>
        ) : (
          <p className="text-foreground font-medium truncate">{value}</p>
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center p-3 rounded-lg bg-muted/50">
      <p className="text-lg font-bold text-foreground">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
