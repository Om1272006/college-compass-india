import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Settings, RotateCw, BookOpen, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const courseOptions = [
  "MBA", "BBA", "B.Tech", "M.Tech", "BCA", "MCA", "B.Com", "M.Com",
  "BA", "MA", "B.Sc", "M.Sc", "LLB", "LLM", "MBBS", "BDS", "B.Pharm",
  "M.Pharm", "BPT", "MPT", "B.Ed", "M.Ed", "BHM", "PGDM", "PhD",
];

interface CourseRule {
  course: string;
  counselorId: string;
}

export default function AssignmentSettingsPage() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const isErpAdmin = hasRole("admin") || hasRole("super_admin");

  const [assignmentMode, setAssignmentMode] = useState<"round_robin" | "course_based">("round_robin");
  const [courseRules, setCourseRules] = useState<CourseRule[]>([
    { course: "MBA", counselorId: "" },
    { course: "B.Tech", counselorId: "" },
  ]);

  const addCourseRule = () => {
    setCourseRules([...courseRules, { course: "", counselorId: "" }]);
  };

  const removeCourseRule = (index: number) => {
    setCourseRules(courseRules.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    // Save to localStorage for now (would normally be a database table)
    localStorage.setItem("crm_assignment_mode", assignmentMode);
    localStorage.setItem("crm_course_rules", JSON.stringify(courseRules));
    toast({ title: "Assignment rules saved", description: `Mode: ${assignmentMode === "round_robin" ? "Round Robin" : "Course Based"}` });
  };

  if (!isErpAdmin) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Access denied. Admin only.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" /> Lead Assignment Rules
        </h1>
        <p className="text-sm text-muted-foreground">Configure how leads are automatically assigned to counselors</p>
      </div>

      {/* Info Card */}
      <Card className="p-4 border-0 shadow-sm bg-primary/5">
        <div className="flex gap-3">
          <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="text-sm text-foreground">
            <p className="font-medium mb-1">How Auto-Assignment Works</p>
            <p className="text-muted-foreground">When a new lead is added without a specific counselor selected, the system will automatically assign it based on the rules configured below.</p>
          </div>
        </div>
      </Card>

      {/* Assignment Mode */}
      <Card className="p-6 border-0 shadow-sm">
        <h3 className="font-semibold mb-4 text-foreground">Assignment Method</h3>
        <div className="space-y-4">
          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${assignmentMode === "round_robin" ? "border-primary bg-primary/5" : "border-border"}`}
            onClick={() => setAssignmentMode("round_robin")}
          >
            <div className="flex items-center gap-3">
              <RotateCw className={`h-5 w-5 ${assignmentMode === "round_robin" ? "text-primary" : "text-muted-foreground"}`} />
              <div>
                <p className="font-medium text-foreground">Round Robin</p>
                <p className="text-sm text-muted-foreground">Leads are assigned to the counselor with the fewest current leads, ensuring equal distribution.</p>
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground bg-muted p-2 rounded">
              Lead 1 → Counselor A (fewest leads) → Lead 2 → Counselor B → Lead 3 → Counselor C
            </div>
          </div>

          <div
            className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${assignmentMode === "course_based" ? "border-primary bg-primary/5" : "border-border"}`}
            onClick={() => setAssignmentMode("course_based")}
          >
            <div className="flex items-center gap-3">
              <BookOpen className={`h-5 w-5 ${assignmentMode === "course_based" ? "text-primary" : "text-muted-foreground"}`} />
              <div>
                <p className="font-medium text-foreground">Course Based Assignment</p>
                <p className="text-sm text-muted-foreground">Leads are assigned based on the course they're interested in. Each course maps to a specific counselor.</p>
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground bg-muted p-2 rounded">
              MBA leads → MBA counselor • Engineering leads → Tech counselor
            </div>
          </div>
        </div>
      </Card>

      {/* Course Rules (only for course_based mode) */}
      {assignmentMode === "course_based" && (
        <Card className="p-6 border-0 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Course → Counselor Mapping</h3>
            <Button variant="outline" size="sm" onClick={addCourseRule}>+ Add Rule</Button>
          </div>
          <div className="space-y-3">
            {courseRules.map((rule, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <Select value={rule.course} onValueChange={(v) => {
                  const updated = [...courseRules];
                  updated[idx].course = v;
                  setCourseRules(updated);
                }}>
                  <SelectTrigger className="w-[150px]"><SelectValue placeholder="Course" /></SelectTrigger>
                  <SelectContent>
                    {courseOptions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                <span className="text-muted-foreground">→</span>
                <div className="flex-1">
                  <Label className="text-xs text-muted-foreground">Counselor (configure in Team page)</Label>
                </div>
                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeCourseRule(idx)}>Remove</Button>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            💡 Leads for courses without a rule will fall back to Round Robin assignment.
          </p>
        </Card>
      )}

      {/* Save */}
      <div className="flex justify-end">
        <Button onClick={handleSave} className="px-8">
          Save Assignment Rules
        </Button>
      </div>
    </div>
  );
}
