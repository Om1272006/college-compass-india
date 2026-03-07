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
  { header: "Company", key: "company" },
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
  // Auto-width columns
  ws["!cols"] = columns.map((_, i) => ({
    wch: Math.max(
      columns[i].header.length,
      ...wsData.slice(1).map((r) => String(r[i]).length)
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
    // Sample row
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
  const columns = COLUMN_MAP[tableType];
  const headerToKey: Record<string, string> = {};
  columns.forEach((c) => {
    headerToKey[c.header.toLowerCase()] = c.key;
  });

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

  if (rawRows.length < 2) {
    return { inserted: 0, errors: ["File is empty or has no data rows."] };
  }

  const headers = rawRows[0].map((h: any) => String(h).toLowerCase().trim());
  const errors: string[] = [];
  const records: any[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || row.every((cell: any) => !cell)) continue;

    const record: any = {};
    headers.forEach((h, idx) => {
      const key = headerToKey[h];
      if (key && !["created_at", "call_count", "ai_score", "is_promoted"].includes(key)) {
        const val = row[idx];
        if (val !== undefined && val !== null && val !== "") {
          record[key] = String(val).trim();
        }
      }
    });

    if (!record.name) {
      errors.push(`Row ${i + 1}: Name is required`);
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
    return { inserted: 0, errors: errors.length ? errors : ["No valid rows found."] };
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

  return { inserted, errors };
}
