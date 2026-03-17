import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, AlertTriangle, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const courseOptions = [
  "MBA", "BBA", "BCA", "MCA", "Data Science", "Digital Marketing",
  "B.Tech", "M.Tech", "B.Com", "M.Com", "BA", "MA", "B.Sc", "M.Sc",
  "LLB", "LLM", "MBBS", "BDS", "B.Pharm", "M.Pharm", "BPT", "MPT",
  "B.Ed", "M.Ed", "BHM", "PGDM", "PhD",
];

const specializationOptions = [
  "Marketing", "Finance", "HR", "Operations", "Analytics",
  "Computer Science", "Information Technology", "Mechanical",
  "Civil", "Electrical", "Electronics", "Biotechnology",
];

const studyModes = ["Regular", "Online", "Hybrid"];

const leadSources = [
  { value: "website", label: "Website Form" },
  { value: "facebook", label: "Facebook Ads" },
  { value: "instagram", label: "Instagram Ads" },
  { value: "google", label: "Google Ads" },
  { value: "referral", label: "College Referral" },
  { value: "walkin", label: "Walk-in Enquiry" },
  { value: "whatsapp", label: "WhatsApp Enquiry" },
  { value: "manual", label: "Manual Entry by Admin" },
];

const cityOptions = [
  "Mumbai", "Delhi", "Bangalore", "Hyderabad", "Chennai", "Kolkata",
  "Pune", "Ahmedabad", "Jaipur", "Lucknow", "Nagpur", "Indore",
  "Nashik", "Bhopal", "Chandigarh", "Patna", "Kochi", "Coimbatore",
];

export default function AddLeadPage() {
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [form, setForm] = useState<Record<string, string>>({
    name: "",
    phone: "",
    email: "",
    city: "",
    course: "",
    specialization: "",
    study_mode: "",
    source: "",
    notes: "",
    follow_up_date: "",
    assigned_to: "",
  });

  const { data: teamMembers } = useQuery({
    queryKey: ["team-members-add-lead"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name");
      return data || [];
    },
    enabled: isErpAdmin,
  });

  const { data: leadCountsByUser } = useQuery({
    queryKey: ["lead-counts-add"],
    queryFn: async () => {
      const { data } = await supabase.from("erp_leads").select("assigned_to");
      const counts: Record<string, number> = {};
      data?.forEach(l => {
        if (l.assigned_to) counts[l.assigned_to] = (counts[l.assigned_to] || 0) + 1;
      });
      return counts;
    },
    enabled: isErpAdmin,
  });

  const getAutoAssignee = () => {
    if (!teamMembers || teamMembers.length === 0) return user?.id;
    let minCount = Infinity;
    let assignee = teamMembers[0].user_id;
    teamMembers.forEach(m => {
      const count = leadCountsByUser?.[m.user_id] || 0;
      if (count < minCount) { minCount = count; assignee = m.user_id; }
    });
    return assignee;
  };

  const checkDuplicate = async (phone: string, email: string) => {
    if (!phone && !email) return null;
    let query = supabase.from("erp_leads").select("id, name, phone, email");
    if (phone && email) query = query.or(`phone.eq.${phone},email.eq.${email}`);
    else if (phone) query = query.eq("phone", phone);
    else query = query.eq("email", email);
    const { data } = await query;
    return data && data.length > 0 ? data[0] : null;
  };

  const handlePhoneBlur = async () => {
    if (form.phone.length >= 10) {
      const dup = await checkDuplicate(form.phone, "");
      if (dup) setDuplicateWarning(`⚠️ Phone "${form.phone}" already exists for "${dup.name}"`);
      else setDuplicateWarning(null);
    }
  };

  const addLead = useMutation({
    mutationFn: async () => {
      const dup = await checkDuplicate(form.phone, form.email);
      if (dup) {
        throw new Error(`Duplicate detected: "${dup.name}" already exists with same ${dup.phone === form.phone ? "phone" : "email"}`);
      }

      const assignedTo = isErpAdmin ? (form.assigned_to || getAutoAssignee()) : user?.id;

      // Build notes with extra fields
      const extraInfo = [];
      if (form.city) extraInfo.push(`City: ${form.city}`);
      if (form.specialization) extraInfo.push(`Specialization: ${form.specialization}`);
      if (form.study_mode) extraInfo.push(`Study Mode: ${form.study_mode}`);
      const fullNotes = [...extraInfo, form.notes].filter(Boolean).join("\n");

      const { data: inserted, error } = await supabase.from("erp_leads").insert({
        name: form.name,
        phone: form.phone || null,
        email: form.email || null,
        company: form.course || null,
        source: form.source || "manual",
        notes: fullNotes || null,
        status: "new" as any,
        follow_up_date: form.follow_up_date || null,
        assigned_to: assignedTo,
        created_by: user?.id,
      }).select("id").single();
      if (error) throw error;

      await supabase.from("lead_timeline").insert({
        lead_id: inserted.id,
        user_id: user?.id!,
        action_type: "lead_created",
        notes: `New lead captured from ${form.source || "manual entry"}`,
      });

      // Send admin notification
      await supabase.from("admin_notifications").insert({
        title: "New Lead Captured",
        message: `${form.name} (${form.course || "Unknown Course"}) from ${form.source || "manual entry"}`,
        type: "lead",
        module: "lead_capture",
        record_id: inserted.id,
      }).select().maybeSingle();

      return inserted;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["lead-capture"] });
      toast({ title: "Lead added successfully!", description: "Lead has been captured and assigned." });
      navigate(`/erp/lead-capture/${data?.id}`);
    },
    onError: (err: any) => {
      if (err.message.includes("Duplicate")) {
        setDuplicateWarning(err.message);
      } else {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    },
  });

  const updateField = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Add New Lead</h1>
          <p className="text-sm text-muted-foreground">Capture a new student enquiry</p>
        </div>
      </div>

      {duplicateWarning && (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{duplicateWarning}</span>
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); addLead.mutate(); }}>
        {/* Student Details */}
        <Card className="p-6 border-0 shadow-sm mb-4">
          <h3 className="font-semibold text-foreground mb-4">Student Details</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={form.name} onChange={(e) => updateField("name", e.target.value)} required placeholder="Enter student name" />
            </div>
            <div className="space-y-1.5">
              <Label>Mobile Number *</Label>
              <Input value={form.phone} onChange={(e) => updateField("phone", e.target.value)} onBlur={handlePhoneBlur} required placeholder="+91 XXXXX XXXXX" type="tel" />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} placeholder="student@email.com" />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Select value={form.city || undefined} onValueChange={(v) => updateField("city", v)}>
                <SelectTrigger><SelectValue placeholder="Select city" /></SelectTrigger>
                <SelectContent>
                  {cityOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Course Details */}
        <Card className="p-6 border-0 shadow-sm mb-4">
          <h3 className="font-semibold text-foreground mb-4">Course Details</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Course Interested</Label>
              <Select value={form.course || undefined} onValueChange={(v) => updateField("course", v)}>
                <SelectTrigger><SelectValue placeholder="Select course" /></SelectTrigger>
                <SelectContent>
                  {courseOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Specialization</Label>
              <Select value={form.specialization || undefined} onValueChange={(v) => updateField("specialization", v)}>
                <SelectTrigger><SelectValue placeholder="Select specialization" /></SelectTrigger>
                <SelectContent>
                  {specializationOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Study Mode</Label>
              <Select value={form.study_mode || undefined} onValueChange={(v) => updateField("study_mode", v)}>
                <SelectTrigger><SelectValue placeholder="Select mode" /></SelectTrigger>
                <SelectContent>
                  {studyModes.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Lead Source & Assignment */}
        <Card className="p-6 border-0 shadow-sm mb-4">
          <h3 className="font-semibold text-foreground mb-4">Lead Source & Assignment</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Lead Source *</Label>
              <Select value={form.source || undefined} onValueChange={(v) => updateField("source", v)}>
                <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
                <SelectContent>
                  {leadSources.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Follow-up Date</Label>
              <Input type="date" value={form.follow_up_date} onChange={(e) => updateField("follow_up_date", e.target.value)} />
            </div>
            {isErpAdmin && (
              <div className="md:col-span-2 space-y-1.5">
                <Label>Assign To Counselor (auto-assign if empty)</Label>
                <Select value={form.assigned_to || undefined} onValueChange={(v) => updateField("assigned_to", v)}>
                  <SelectTrigger><SelectValue placeholder="Auto-assign (Round Robin)" /></SelectTrigger>
                  <SelectContent>
                    {teamMembers?.map(m => (
                      <SelectItem key={m.user_id} value={m.user_id}>
                        {m.full_name || m.email} ({leadCountsByUser?.[m.user_id] || 0} leads)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </Card>

        {/* Notes */}
        <Card className="p-6 border-0 shadow-sm mb-6">
          <h3 className="font-semibold text-foreground mb-4">Additional Notes</h3>
          <Textarea
            value={form.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            rows={4}
            placeholder="Any additional information about the student..."
          />
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={addLead.isPending} className="flex-1">
            <UserPlus className="h-4 w-4 mr-2" />
            {addLead.isPending ? "Adding Lead..." : "Add Lead"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
