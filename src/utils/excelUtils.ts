import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

// ── Column mappings for each table ──────────────────────────────
const LEADS_COLUMNS = [
  { header: "Name", key: "name" },
  { header: "Email", key: "email" },
  { header: "Phone", key: "phone" },
  { header: "Course Interest", key: "course_interest" },
  { header: "City", key: "city" },
  { header: "Stage", key: "lead_stage" },
  { header: "Status", key: "status" },
  { header: "Source Page", key: "source_page" },
  { header: "Follow-up Date", key: "follow_up_date" },
  { header: "Notes", key: "notes" },
  { header: "Created At", key: "created_at" },
];

const ERP_LEADS_COLUMNS = [
  { header: "Name", key: "name" },
  { header: "Email", key: "email" },
  { header: "Phone", key: "phone" },
  { header: "Course", key: "company" },
  { header: "Source", key: "source" },
  { header: "Status", key: "status" },
  { header: "Notes", key: "notes" },
  { header: "Follow-up Date", key: "follow_up_date" },
  { header: "Call Count", key: "call_count" },
  { header: "Created At", key: "created_at" },
];

const PROSPECTS_COLUMNS = [
  { header: "Name", key: "name" },
  { header: "Email", key: "email" },
  { header: "Phone", key: "phone" },
  { header: "Company", key: "company" },
  { header: "Source", key: "source" },
  { header: "Notes", key: "notes" },
  { header: "AI Score", key: "ai_score" },
  { header: "Call Count", key: "call_count" },
  { header: "Is Promoted", key: "is_promoted" },
  { header: "Created At", key: "created_at" },
];

type TableType = "leads" | "erp_leads" | "prospects";

const COLUMN_MAP: Record<TableType, typeof LEADS_COLUMNS> = {
  leads: LEADS_COLUMNS,
  erp_leads: ERP_LEADS_COLUMNS,
  prospects: PROSPECTS_COLUMNS,
};

// ── Flexible header aliases ─────────────────────────────────────
// Maps various possible Excel column names to our internal keys
const HEADER_ALIASES: Record<string, string[]> = {
  name: ["name", "naam", "student", "student name", "student_name", "full name", "full_name", "candidate", "candidate name", "applicant", "student's name"],
  email: ["email", "email id", "email_id", "e-mail", "mail", "email address", "emailid"],
  phone: ["phone", "phone number", "phone_number", "mobile", "mobile number", "mobile_number", "contact", "contact number", "contact_number", "mob", "cell", "telephone", "whatsapp", "whatsapp number", "mobile no", "phone no", "contact no"],
  company: ["course", "course name", "course_name", "program", "programme", "stream", "branch", "department", "dept", "course applied"],
  college: ["college", "college name", "university", "institute", "institution", "company name", "company"],
  source: ["source", "lead source", "lead_source", "channel", "medium", "how did you hear", "reference"],
  status: ["status", "lead status", "lead_status", "current status"],
  notes: ["notes", "note", "remarks", "remark", "comment", "comments", "description"],
  follow_up_date: ["follow up date", "follow_up_date", "followup date", "follow-up date", "next follow up", "callback date"],
  course_interest: ["course interest", "course_interest", "interested course"],
  city: ["city", "location", "place", "town", "district"],
  lead_stage: ["stage", "lead stage", "lead_stage"],
  source_page: ["source page", "source_page", "page", "landing page"],
  call_count: ["call count", "call_count", "calls", "total calls"],
  ai_score: ["ai score", "ai_score", "score"],
  is_promoted: ["is promoted", "is_promoted", "promoted"],
};

function resolveHeaderKey(rawHeader: unknown): string | null {
  if (rawHeader === undefined || rawHeader === null) return null;
  const str = String(rawHeader);
  if (!str || str.trim().length === 0) return null;
  const h = str.toLowerCase().trim().replace(/[_\-\s]+/g, " ");
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    try {
      if (aliases.some((a) => a === h || h.includes(a))) {
        return key;
      }
    } catch {
      continue;
    }
  }
  return null;
}

// ── Export to Excel ─────────────────────────────────────────────
export async function exportToExcel(tableType: TableType, existingData?: any[]) {
  const columns = COLUMN_MAP[tableType];

  let rows = existingData;
  if (!rows) {
    const { data, error } = await supabase
      .from(tableType)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw error;
    rows = data || [];
  }

  const wsData = [
    columns.map((c) => c.header),
    ...rows.map((row) =>
      columns.map((c) => {
        const val = row[c.key];
        if (val === null || val === undefined) return "";
        if (c.key === "created_at" || c.key === "follow_up_date") {
          try { return format(new Date(val), "yyyy-MM-dd HH:mm"); } catch { return val; }
        }
        return val;
      })
    ),
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws["!cols"] = columns.map((_, i) => ({
    wch: Math.max(
      columns[i].header.length,
      ...wsData.slice(1).map((r) => String(r[i] || "").length)
    ) + 2,
  }));

  const wb = XLSX.utils.book_new();
  const sheetName = tableType.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const fileName = `${tableType}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

// ── Download template ───────────────────────────────────────────
export function downloadTemplate(tableType: TableType) {
  const columns = COLUMN_MAP[tableType].filter(
    (c) => !["created_at", "call_count", "ai_score", "is_promoted"].includes(c.key)
  );

  const ws = XLSX.utils.aoa_to_sheet([
    columns.map((c) => c.header),
    columns.map((c) => {
      const samples: Record<string, string> = {
        name: "John Doe",
        email: "john@example.com",
        phone: "9876543210",
        company: "ABC Corp",
        source: "website",
        course_interest: "B.Tech",
        city: "Delhi",
        lead_stage: "new",
        status: "new",
        source_page: "homepage",
        notes: "Interested in admission",
        follow_up_date: "2026-04-01",
      };
      return samples[c.key] || "";
    }),
  ]);

  ws["!cols"] = columns.map((c) => ({ wch: Math.max(c.header.length, 15) }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Template");
  XLSX.writeFile(wb, `${tableType}-template.xlsx`);
}

// ── Import from Excel ───────────────────────────────────────────
export async function importFromExcel(
  file: File,
  tableType: TableType,
  userId?: string
): Promise<{ inserted: number; errors: string[] }> {
  const skipKeys = ["created_at", "call_count", "ai_score", "is_promoted"];

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  
  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    return { inserted: 0, errors: ["Excel file has no sheets."] };
  }
  
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) {
    return { inserted: 0, errors: ["Could not read the first sheet."] };
  }

  const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

  if (!rawRows || rawRows.length < 2) {
    return { inserted: 0, errors: ["File is empty or has no data rows."] };
  }

  const rawHeaders = rawRows[0];
  if (!rawHeaders || !Array.isArray(rawHeaders)) {
    return { inserted: 0, errors: ["Could not read column headers from the file."] };
  }

  // Build header-to-key mapping using flexible aliases
  const headerKeyMap: (string | null)[] = rawHeaders.map((h) => {
    if (h === undefined || h === null) return null;
    return resolveHeaderKey(String(h));
  });

  // Determine which table-valid keys exist
  const validTableKeys = COLUMN_MAP[tableType].map((c) => c.key);

  const errors: string[] = [];
  const records: any[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((cell: any) => cell === undefined || cell === null || cell === "")) continue;

    const record: any = {};
    let collegeValue = "";
    headerKeyMap.forEach((key, idx) => {
      if (!key) return;
      if (skipKeys.includes(key)) return;

      const val = row[idx];
      if (val !== undefined && val !== null && val !== "") {
        let strVal = String(val).trim();
        
        // For phone numbers, clean up and keep digits
        if (key === "phone") {
          // Handle scientific notation from Excel (e.g., 9.87654E+09)
          if (typeof val === "number") {
            strVal = Math.round(val).toString();
          }
          strVal = strVal.replace(/[^\d+]/g, "");
          if (/^\d+$/.test(strVal) && strVal.length > 15) {
            strVal = strVal.slice(0, 15);
          }
        }

        // Store college separately to append to notes
        if (key === "college") {
          collegeValue = strVal;
          return;
        }
        
        // Map "course" related keys properly for different tables
        if (key === "course_interest" && tableType === "erp_leads") {
          record["company"] = strVal; // ERP leads use "company" for course
        } else if (key === "company" && tableType === "leads") {
          record["course_interest"] = strVal; // Website leads use "course_interest"
        } else if (validTableKeys.includes(key)) {
          record[key] = strVal;
        }
      }
    });

    // Append college info to notes
    if (collegeValue) {
      const existingNotes = record.notes || "";
      record.notes = existingNotes ? `${existingNotes} | College: ${collegeValue}` : `College: ${collegeValue}`;
    }

    // Try to find name from any available field if not directly mapped
    if (!record.name) {
      // Check if there's any unmapped text column that could be a name
      for (let idx = 0; idx < rawHeaders.length; idx++) {
        if (headerKeyMap[idx] === null && row[idx] && typeof row[idx] === "string" && row[idx].trim().length > 1) {
          const val = String(row[idx]).trim();
          // If it looks like a name (not a number, not an email)
          if (!/^\d+$/.test(val) && !val.includes("@") && val.length < 100) {
            record.name = val;
            break;
          }
        }
      }
    }

    if (!record.name) {
      errors.push(`Row ${i + 1}: Name is required - skipped`);
      continue;
    }

    // Add defaults
    if (tableType === "leads") {
      record.status = record.status || "new";
      record.lead_stage = record.lead_stage || record.status || "new";
    } else if (tableType === "erp_leads") {
      record.status = record.status || "new";
      if (userId) {
        record.created_by = userId;
        record.assigned_to = record.assigned_to || userId;
      }
    } else if (tableType === "prospects") {
      if (userId) {
        record.created_by = userId;
        record.assigned_to = record.assigned_to || userId;
      }
    }

    records.push(record);
  }

  if (records.length === 0) {
    return { inserted: 0, errors: errors.length ? errors : ["No valid rows found. Make sure your file has a 'Name' column (or Student Name, Candidate, etc.)."] };
  }

  // Insert in batches
  const batchSize = 100;
  let inserted = 0;

  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const { error } = await supabase.from(tableType).insert(batch);
    if (error) {
      errors.push(`Batch ${Math.floor(i / batchSize) + 1}: ${error.message}`);
    } else {
      inserted += batch.length;
    }
  }

  // Sync: if uploaded to "leads", also insert into "erp_leads" (and vice versa)
  if (inserted > 0) {
    try {
      if (tableType === "leads") {
        const erpRecords = records.map((r) => ({
          name: r.name,
          email: r.email || null,
          phone: r.phone || null,
          company: r.course_interest || null,
          source: r.source_page || null,
          notes: r.notes || null,
          status: "new" as const,
          created_by: userId || null,
        }));
        for (let i = 0; i < erpRecords.length; i += batchSize) {
          await supabase.from("erp_leads").insert(erpRecords.slice(i, i + batchSize));
        }
      } else if (tableType === "erp_leads") {
        const websiteRecords = records.map((r) => ({
          name: r.name,
          email: r.email || null,
          phone: r.phone || null,
          course_interest: r.company || null,
          source_page: r.source || null,
          notes: r.notes || null,
          status: "new",
          lead_stage: "new",
        }));
        for (let i = 0; i < websiteRecords.length; i += batchSize) {
          await supabase.from("leads").insert(websiteRecords.slice(i, i + batchSize));
        }
      }
    } catch (syncErr: any) {
      console.warn("Sync to other table failed:", syncErr.message);
    }
  }

  return { inserted, errors };
}
