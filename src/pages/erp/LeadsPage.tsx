import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Phone, Clock } from "lucide-react";
import { format } from "date-fns";

const outcomeColors: Record<string, string> = {
  answered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  no_answer: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  busy: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  voicemail: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  wrong_number: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  callback_requested: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
};

export default function LeadsPage() {
  const { data: callLogs, isLoading } = useQuery({
    queryKey: ["erp-call-logs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("erp_call_logs")
        .select("*, erp_leads(name, phone, company)")
        .order("created_at", { ascending: false })
        .limit(100);
      return data || [];
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Call Logs</h1>
        <p className="text-sm text-muted-foreground">View all call activity across leads</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent/10 text-accent"><Phone className="h-4 w-4" /></div>
            <div>
              <p className="text-xl font-bold">{callLogs?.length || 0}</p>
              <p className="text-xs text-muted-foreground">Total Calls</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600"><Phone className="h-4 w-4" /></div>
            <div>
              <p className="text-xl font-bold">{callLogs?.filter(c => c.outcome === "answered").length || 0}</p>
              <p className="text-xs text-muted-foreground">Answered</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600"><Phone className="h-4 w-4" /></div>
            <div>
              <p className="text-xl font-bold">{callLogs?.filter(c => c.outcome === "no_answer").length || 0}</p>
              <p className="text-xs text-muted-foreground">No Answer</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 border-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600"><Clock className="h-4 w-4" /></div>
            <div>
              <p className="text-xl font-bold">
                {callLogs ? Math.round(callLogs.reduce((s, c) => s + (c.duration_minutes || 0), 0)) : 0}m
              </p>
              <p className="text-xs text-muted-foreground">Total Duration</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="border-0 shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : callLogs?.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No call logs yet</TableCell></TableRow>
            ) : (
              callLogs?.map((log: any) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <div className="font-medium">{log.erp_leads?.name || "Unknown"}</div>
                    <div className="text-xs text-muted-foreground">{log.erp_leads?.phone || ""}</div>
                  </TableCell>
                  <TableCell>{log.duration_minutes}m {log.duration_seconds}s</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={outcomeColors[log.outcome] || ""}>
                      {log.outcome?.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">{log.notes || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(new Date(log.created_at), "MMM d, h:mm a")}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
