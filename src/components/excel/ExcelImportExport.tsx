import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import { exportToExcel, importFromExcel, downloadTemplate } from "@/utils/excelUtils";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";

type TableType = "leads" | "erp_leads" | "prospects";

interface ExcelImportExportProps {
  tableType: TableType;
  userId?: string;
  existingData?: Record<string, unknown>[];
  onImportComplete?: () => void;
  label?: string;
}

export function ExcelImportExport({
  tableType,
  userId,
  existingData,
  onImportComplete,
  label = "Data",
}: ExcelImportExportProps) {
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<{ inserted: number; errors: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleExport = async () => {
    setExporting(true);
    try {
      const fileName = await exportToExcel(tableType, existingData);
      toast({ title: "Exported successfully", description: `Downloaded ${fileName}` });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Unknown error";
      toast({ title: "Export failed", description: message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setResult(null);
    try {
      const res = await importFromExcel(file, tableType, userId);
      setResult(res);
      if (res.inserted > 0) {
        toast({ title: "Import complete", description: `${res.inserted} records imported` });
        onImportComplete?.();
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Unknown error";
      setResult({ inserted: 0, errors: [message] });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
          <Download className="h-4 w-4 mr-1" />
          {exporting ? "Exporting..." : "Export Excel"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => { setImportOpen(true); setResult(null); }}>
          <Upload className="h-4 w-4 mr-1" /> Import Excel
        </Button>
      </div>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Import {label}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg border border-dashed border-border p-6 text-center">
              <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground mb-3">
                Upload an Excel file (.xlsx, .xls) with {label.toLowerCase()} data
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button onClick={() => fileRef.current?.click()} disabled={importing}>
                {importing ? "Importing..." : "Choose File"}
              </Button>
            </div>

            {importing && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Processing...</p>
                <Progress value={50} />
              </div>
            )}

            {result && (
              <div className="space-y-2">
                {result.inserted > 0 && (
                  <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {result.inserted} records imported successfully
                  </div>
                )}
                {result.errors.length > 0 && (
                  <div className="space-y-1">
                    {result.errors.map((err, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                        {err}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-border">
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => downloadTemplate(tableType)}>
                <Download className="h-3 w-3 mr-1" /> Download Template
              </Button>
              <p className="text-xs text-muted-foreground mt-1">
                Download the template to see the expected column format
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
