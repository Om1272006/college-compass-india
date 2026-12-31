import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Settings, RotateCw, BookOpen, Info, Users, Trash2, Plus, Save, Shield,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const courseOptions = [
  "MBA", "BBA", "B.Tech", "M.Tech", "BCA", "MCA", "B.Com", "M.Com",
  "BA", "MA", "B.Sc", "M.Sc", "LLB", "LLM", "MBBS", "BDS", "B.Pharm",
  "M.Pharm", "BPT", "MPT", "B.Ed", "M.Ed", "BHM", "PGDM", "PhD",
  "Data Science", "Digital Marketing",
];

const selectClassName =
  "flex h-10 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";

interface CourseRule {
  course: string;
  counselorId: string;
  counselorName: string;
}

interface CounselorEntry {
  userId: string;
  name: string;
  email: string;
  isActive: boolean;
}

const STORAGE_KEY_MODE = "crm_assignment_mode";
const STORAGE_KEY_RULES = "crm_course_rules";
const STORAGE_KEY_COUNSELORS = "crm_active_counselors";
const STORAGE_KEY_RR_INDEX = "crm_round_robin_index";

export default function AssignmentSettingsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isErpAdmin = hasRole("super_admin") || hasRole("super_admin");

  const [assignmentMode, setAssignmentMode] = useState<"round_robin" | "course_based">("round_robin");
  const [courseRules, setCourseRules] = useState<CourseRule[]>([]);
  const [activeCounselors, setActiveCounselors] = useState<string[]>([]);

  // Fetch all team members
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["team-members-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, email, full_name, is_active");
      return (data || []).filter((p) => p.is_active !== false);
    },
    enabled: isErpAdmin,
  });

  // Load saved settings
  useEffect(() => {
    const mode = localStorage.getItem(STORAGE_KEY_MODE) as "round_robin" | "course_based" | null;
    if (mode) setAssignmentMode(mode);

    const savedRules = localStorage.getItem(STORAGE_KEY_RULES);
    if (savedRules) {
      try { setCourseRules(JSON.parse(savedRules)); } catch {}
    }

    const savedCounselors = localStorage.getItem(STORAGE_KEY_COUNSELORS);
    if (savedCounselors) {
      try { setActiveCounselors(JSON.parse(savedCounselors)); } catch {}
    }
  }, []);

  // Auto-activate all counselors if none set
  useEffect(() => {
    if (teamMembers.length > 0 && activeCounselors.length === 0) {
      setActiveCounselors(teamMembers.map((m) => m.user_id));
    }
  }, [teamMembers]);

  const toggleCounselor = (userId: string) => {
    setActiveCounselors((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const addCourseRule = () => {
    setCourseRules([...courseRules, { course: "", counselorId: "", counselorName: "" }]);
  };

  const removeCourseRule = (index: number) => {
    setCourseRules(courseRules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, field: keyof CourseRule, value: string) => {
    const updated = [...courseRules];
    updated[index] = { ...updated[index], [field]: value };
    if (field === "counselorId") {
      const member = teamMembers.find((m) => m.user_id === value);
      updated[index].counselorName = member?.full_name || member?.email || "";
    }
    setCourseRules(updated);
  };

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY_MODE, assignmentMode);
    localStorage.setItem(STORAGE_KEY_RULES, JSON.stringify(courseRules));
    localStorage.setItem(STORAGE_KEY_COUNSELORS, JSON.stringify(activeCounselors));
    toast({
      title: "Assignment rules saved ✅",
      description: `Mode: ${assignmentMode === "round_robin" ? "Round Robin" : "Course Based"} • ${activeCounselors.length} active counselors`,
    });
  };

  if (!isErpAdmin) {
    return (
      <div className="flex items-center justify-center h-64">
        <Shield className="h-8 w-8 text-muted-foreground mb-2" />
        <p className="text-muted-foreground">Access denied. Admin only.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" /> Lead Assignment Rules
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure how incoming leads are automatically assigned to counselors
        </p>
      </div>

      {/* Info Card */}
      <Card className="p-4 border-0 shadow-sm bg-primary/5">
        <div className="flex gap-3">
          <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="text-sm text-foreground">
            <p className="font-medium mb-1">Auto-Assignment Logic</p>
            <p className="text-muted-foreground">
              Course-based rules take priority. If no course rule matches, the system falls back to Round Robin.
              Round Robin assigns leads sequentially to active counselors in rotation.
            </p>
          </div>
        </div>
      </Card>

      {/* Active Counselors */}
      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-5 w-5 text-primary" />
          <h3 className="font-semibold text-foreground">Active Counselors</h3>
          <Badge variant="secondary" className="ml-auto">
            {activeCounselors.length} of {teamMembers.length} active
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Only active counselors will receive auto-assigned leads.
        </p>
        <div className="space-y-2">
          {teamMembers.map((member) => (
            <div
              key={member.user_id}
              className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                  {(member.full_name || member.email || "?")[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {member.full_name || member.email}
                  </p>
                  <p className="text-xs text-muted-foreground">{member.email}</p>
                </div>
              </div>
              <Switch
                checked={activeCounselors.includes(member.user_id)}
                onCheckedChange={() => toggleCounselor(member.user_id)}
              />
            </div>
          ))}
          {teamMembers.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No team members found. Invite users from the Team page.
            </p>
          )}
        </div>
      </Card>

      {/* Assignment Mode */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Assignment Method</h3>
        <div className="space-y-4">
          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
              assignmentMode === "round_robin" ? "border-primary bg-primary/5" : "border-border"
            }`}
            onClick={() => setAssignmentMode("round_robin")}
          >
            <div className="flex items-center gap-3">
              <RotateCw
                className={`h-5 w-5 ${
                  assignmentMode === "round_robin" ? "text-primary" : "text-muted-foreground"
                }`}
              />
              <div>
                <p className="font-medium text-foreground">Round Robin</p>
                <p className="text-sm text-muted-foreground">
                  Leads assigned sequentially to active counselors in rotation.
                </p>
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground bg-muted p-2 rounded font-mono">
              Lead 1 → Counselor A → Lead 2 → Counselor B → Lead 3 → Counselor C → Lead 4 → Counselor A ...
            </div>
          </div>

          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
              assignmentMode === "course_based" ? "border-primary bg-primary/5" : "border-border"
            }`}
            onClick={() => setAssignmentMode("course_based")}
          >
            <div className="flex items-center gap-3">
              <BookOpen
                className={`h-5 w-5 ${
                  assignmentMode === "course_based" ? "text-primary" : "text-muted-foreground"
                }`}
              />
              <div>
                <p className="font-medium text-foreground">Course-Based Assignment</p>
                <p className="text-sm text-muted-foreground">
                  Leads routed to specific counselors based on course interest. Unmatched leads use Round Robin fallback.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Course Rules */}
      {assignmentMode === "course_based" && (
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Course → Counselor Mapping</h3>
            <Button variant="outline" size="sm" onClick={addCourseRule}>
              <Plus className="h-4 w-4 mr-1" /> Add Rule
            </Button>
          </div>
          <div className="space-y-3">
            {courseRules.map((rule, idx) => (
              <div key={idx} className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                <select
                  className={selectClassName + " w-full sm:w-[180px]"}
                  value={rule.course}
                  onChange={(e) => updateRule(idx, "course", e.target.value)}
                >
                  <option value="">Select course</option>
                  {courseOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <span className="text-muted-foreground hidden sm:block">→</span>
                <select
                  className={selectClassName + " w-full sm:flex-1"}
                  value={rule.counselorId}
                  onChange={(e) => updateRule(idx, "counselorId", e.target.value)}
                >
                  <option value="">Select counselor</option>
                  {teamMembers
                    .filter((m) => activeCounselors.includes(m.user_id))
                    .map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name || m.email}
                      </option>
                    ))}
                </select>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive shrink-0"
                  onClick={() => removeCourseRule(idx)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {courseRules.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No course rules configured. Click "Add Rule" to start.
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            💡 Leads for courses without a rule will fall back to Round Robin.
          </p>
        </Card>
      )}

      {/* Save */}
      <div className="flex justify-end">
        <Button onClick={handleSave} className="px-8 gap-2">
          <Save className="h-4 w-4" /> Save Assignment Rules
        </Button>
      </div>
    </div>
  );
}
