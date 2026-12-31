import { useEffect, useRef, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Clock, LogIn, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";

export default function AttendancePage() {
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const markedAbsentRef = useRef(false);
  const isAdmin = hasRole("super_admin") || hasRole("super_admin");

  const defaultFrom = format(startOfMonth(subMonths(new Date(), 1)), "yyyy-MM-dd");
  const defaultTo = format(endOfMonth(new Date()), "yyyy-MM-dd");
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");

  // Auto-mark previous day absences on page load
  useEffect(() => {
    if (markedAbsentRef.current) return;
    markedAbsentRef.current = true;
    
    const markPreviousDayAbsent = async () => {
      try {
        const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
        await fetch(
          `https://${projectId}.supabase.co/functions/v1/mark-absent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: "previous" }),
          }
        );
        queryClient.invalidateQueries({ queryKey: ["erp-attendance"] });
      } catch (e) {
        // Silent fail - non-critical
      }
    };
    markPreviousDayAbsent();
  }, [queryClient]);

  const { data: attendance } = useQuery({
    queryKey: ["erp-attendance", user?.id, fromDate, toDate, isAdmin],
    queryFn: async () => {
      const fromIso = new Date(`${fromDate}T00:00:00`).toISOString();
      const toIso = new Date(`${toDate}T23:59:59`).toISOString();
      const all: any[] = [];
      const pageSize = 1000;
      let from = 0;
      while (true) {
        let query = supabase
          .from("erp_attendance")
          .select("*")
          .gte("check_in", fromIso)
          .lte("check_in", toIso)
          .order("check_in", { ascending: false })
          .range(from, from + pageSize - 1);
        if (!isAdmin && user?.id) query = query.eq("user_id", user.id);
        const { data, error } = await query;
        if (error || !data || data.length === 0) break;
        all.push(...data);
        if (data.length < pageSize) break;
        from += pageSize;
      }
      return all;
    },
  });

  // Fetch profiles for admin to show user names
  const { data: profiles } = useQuery({
    queryKey: ["profiles-for-attendance"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, full_name, email");
      return data || [];
    },
    enabled: isAdmin,
  });

  const profileMap = useMemo(() => {
    const map: Record<string, { name: string; email: string }> = {};
    profiles?.forEach((p) => {
      map[p.user_id] = { name: p.full_name || p.email || "Unknown", email: p.email || "" };
    });
    return map;
  }, [profiles]);

  const filteredAttendance = useMemo(() => {
    return (attendance ?? []).filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (isAdmin && userFilter !== "all" && a.user_id !== userFilter) return false;
      return true;
    });
  }, [attendance, statusFilter, userFilter, isAdmin]);

  const exportToExcel = () => {
    const rows = filteredAttendance.map((a) => {
      const dur = a.check_out
        ? Math.round((new Date(a.check_out).getTime() - new Date(a.check_in).getTime()) / 60000)
        : null;
      const profile = profileMap[a.user_id];
      const row: Record<string, any> = {};
      if (isAdmin) {
        row["User"] = profile?.name || "Unknown";
        row["Email"] = profile?.email || "";
      }
      row["Date"] = format(new Date(a.check_in), "yyyy-MM-dd");
      row["Check In"] = a.status === "absent" ? "" : format(new Date(a.check_in), "h:mm a");
      row["Check Out"] = a.check_out ? format(new Date(a.check_out), "h:mm a") : "";
      row["Status"] = a.status;
      row["Duration"] = dur ? `${Math.floor(dur / 60)}h ${dur % 60}m` : "";
      return row;
    });
    if (rows.length === 0) {
      toast({ title: "No data", description: "Nothing to export for current filters.", variant: "destructive" });
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    XLSX.writeFile(wb, `attendance_${fromDate}_to_${toDate}.xlsx`);
    toast({ title: "Exported", description: `${rows.length} records downloaded.` });
  };

  // Use IST date for "today" comparison so it works regardless of the user's browser timezone.
  const istTodayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const istDateStr = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));

  // Find today's present record (prefer one that is still open for checkout).
  const todaysPresentRecords = (attendance ?? []).filter(
    (a) => istDateStr(a.check_in) === istTodayStr && a.status !== "absent"
  );
  const openTodayRecord = todaysPresentRecords.find((a) => !a.check_out);
  const todayRecord = openTodayRecord ?? todaysPresentRecords[0];

  const todayAbsent = attendance?.find(
    (a) => istDateStr(a.check_in) === istTodayStr && a.status === "absent"
  );

  const checkIn = useMutation({
    mutationFn: async () => {
      // Guard: never double-insert if a record already exists for today.
      if (todayRecord) {
        throw new Error("You have already checked in today.");
      }
      const { error } = await supabase.from("erp_attendance").insert({
        user_id: user?.id!,
        check_in: new Date().toISOString(),
        status: "present",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp-attendance"] });
      toast({ title: "Checked in successfully!" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const checkOut = useMutation({
    mutationFn: async () => {
      if (!todayRecord) throw new Error("No check-in found for today.");
      if (todayRecord.check_out) throw new Error("You have already checked out today.");
      const { error } = await supabase.from("erp_attendance").update({
        check_out: new Date().toISOString(),
      }).eq("id", todayRecord.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp-attendance"] });
      toast({ title: "Checked out successfully!" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Attendance</h1>
        <p className="text-sm text-muted-foreground">Track your daily attendance</p>
      </div>

      <Card className="p-6 border-0 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Today - {format(new Date(), "EEEE, MMM d, yyyy")}</h3>
            {todayRecord ? (
              <p className="text-sm text-muted-foreground mt-1">
                Checked in at {format(new Date(todayRecord.check_in), "h:mm a")}
                {todayRecord.check_out && ` • Checked out at ${format(new Date(todayRecord.check_out), "h:mm a")}`}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">Not checked in yet</p>
            )}
          </div>
          <div className="flex gap-2">
            {!todayRecord ? (
              <Button onClick={() => checkIn.mutate()} className="bg-accent hover:bg-accent/90 text-accent-foreground" disabled={checkIn.isPending}>
                <LogIn className="h-4 w-4 mr-2" />{checkIn.isPending ? "..." : "Check In"}
              </Button>
            ) : !todayRecord.check_out ? (
              <Button onClick={() => checkOut.mutate()} variant="outline" disabled={checkOut.isPending}>
                <LogOut className="h-4 w-4 mr-2" />{checkOut.isPending ? "..." : "Check Out"}
              </Button>
            ) : (
              <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                <Clock className="h-3 w-3 mr-1" /> Day Complete
              </Badge>
            )}
          </div>
        </div>
      </Card>

      <Card className="border-0 shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 p-4 border-b bg-muted/30">
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground mb-1">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground mb-1">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFromDate(format(startOfMonth(new Date()), "yyyy-MM-dd"));
              setToDate(format(endOfMonth(new Date()), "yyyy-MM-dd"));
            }}
          >
            This Month
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFromDate(format(startOfMonth(subMonths(new Date(), 1)), "yyyy-MM-dd"));
              setToDate(format(endOfMonth(new Date()), "yyyy-MM-dd"));
            }}
          >
            Last 2 Months
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFromDate(format(startOfMonth(subMonths(new Date(), 5)), "yyyy-MM-dd"));
              setToDate(format(endOfMonth(new Date()), "yyyy-MM-dd"));
            }}
          >
            Last 6 Months
          </Button>
          <div className="flex flex-col">
            <label className="text-xs text-muted-foreground mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
            </select>
          </div>
          {isAdmin && (
            <div className="flex flex-col">
              <label className="text-xs text-muted-foreground mb-1">User</label>
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[160px]"
              >
                <option value="all">All Users</option>
                {profiles?.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.full_name || p.email}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {filteredAttendance.length} records
            </span>
            <Button
              size="sm"
              onClick={exportToExcel}
              className="bg-accent hover:bg-accent/90 text-accent-foreground"
            >
              <Download className="h-4 w-4 mr-2" />
              Export Excel
            </Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              {isAdmin && <TableHead>User</TableHead>}
              <TableHead>Date</TableHead>
              <TableHead>Check In</TableHead>
              <TableHead>Check Out</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Duration</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAttendance.map((a) => {
              const dur = a.check_out
                ? Math.round((new Date(a.check_out).getTime() - new Date(a.check_in).getTime()) / 60000)
                : null;
              const profile = profileMap[a.user_id];
              return (
                <TableRow key={a.id}>
                  {isAdmin && (
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{profile?.name || "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">{profile?.email || ""}</p>
                      </div>
                    </TableCell>
                  )}
                  <TableCell className="font-medium">{format(new Date(a.check_in), "MMM d, yyyy")}</TableCell>
                  <TableCell>{a.status === 'absent' ? "—" : format(new Date(a.check_in), "h:mm a")}</TableCell>
                  <TableCell>{a.check_out ? format(new Date(a.check_out), "h:mm a") : "—"}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={
                      a.status === 'absent' 
                        ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                    }>
                      {a.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{dur ? `${Math.floor(dur / 60)}h ${dur % 60}m` : "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
