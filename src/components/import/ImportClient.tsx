"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { BUYER_IMPORT_FIELDS } from "@/lib/import/parser";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ValidationRow {
  rowNumber: number;
  raw: Record<string, string>;
  status: "valid" | "invalid" | "duplicate";
  errors: string[];
  duplicateReason?: string;
  matchedBuyerId?: string;
}

interface PreviewResponse {
  fileName: string;
  fileType: "xlsx" | "csv";
  headers: string[];
  mapping: Record<string, string>;
  previewRows: Array<Record<string, string>>;
  results: ValidationRow[];
  summary: {
    totalRecords: number;
    validRecords: number;
    invalidRecords: number;
    duplicateRecords: number;
  };
}

interface ImportResultSummary {
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  importedRecords: number;
  failedRecords: number;
  errorRows: Array<{
    row: number;
    reason: string;
    raw: Record<string, string>;
  }>;
}

interface ImportHistoryItem {
  id: string;
  fileName: string;
  fileType: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  importedRecords: number;
  failedRecords: number;
  duplicateStrategy: string;
  status: string;
  createdAt: string;
}

export function ImportClient() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateStrategy, setDuplicateStrategy] = useState<
    "skip" | "update" | "manual"
  >("skip");
  const [manualApprovedRows, setManualApprovedRows] = useState<Set<number>>(
    new Set()
  );

  const [importResult, setImportResult] = useState<ImportResultSummary | null>(
    null
  );
  const [history, setHistory] = useState<ImportHistoryItem[]>([]);

  const loadHistory = () => {
    fetch("/api/import/history")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.items) {
          setHistory(json.data.items);
        }
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const runPreview = async (
    targetFile: File,
    customMapping?: Record<string, string>
  ) => {
    const lower = targetFile.name.toLowerCase();
    if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
      toast.error("Only .xlsx and .csv files are supported.");
      return;
    }
    if (targetFile.size > 4 * 1024 * 1024) {
      toast.error("File exceeds the 4 MB upload limit.");
      return;
    }

    setLoadingPreview(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", targetFile);
      if (customMapping) {
        formData.append("mapping", JSON.stringify(customMapping));
      }

      const res = await fetch("/api/import/preview", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to parse spreadsheet.");
        return;
      }

      const data = json.data as PreviewResponse;
      setFile(targetFile);
      setPreview(data);
      setMapping(data.mapping);
      setManualApprovedRows(new Set());
      toast.success(`Validated ${data.summary.totalRecords} row(s) from ${data.fileName}.`);
    } catch {
      toast.error("Error while previewing file.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!file || !preview) return;
    setConfirming(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mapping", JSON.stringify(mapping));
      formData.append("duplicateStrategy", duplicateStrategy);
      if (duplicateStrategy === "manual") {
        formData.append(
          "manualRows",
          JSON.stringify(Array.from(manualApprovedRows))
        );
      }

      const res = await fetch("/api/import/confirm", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Import failed.");
        return;
      }

      setImportResult(json.data as ImportResultSummary);
      toast.success(json.message);
      loadHistory();
    } catch {
      toast.error("Network error during import.");
    } finally {
      setConfirming(false);
    }
  };

  const downloadErrorReport = () => {
    if (!importResult || importResult.errorRows.length === 0) return;
    const escape = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;
    const sampleKeys = Object.keys(importResult.errorRows[0].raw || {});
    const headers = ["Row Number", "Failure Reason", ...sampleKeys];
    const lines = importResult.errorRows.map((err) =>
      [
        err.row,
        err.reason,
        ...sampleKeys.map((k) => err.raw[k] ?? ""),
      ]
        .map(escape)
        .join(",")
    );
    const csv = `\uFEFF${headers.map(escape).join(",")}\n${lines.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LeadBridge_Import_Errors_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const duplicateRows = preview?.results.filter((r) => r.status === "duplicate") ?? [];
  const invalidRows = preview?.results.filter((r) => r.status === "invalid") ?? [];

  return (
    <div className="space-y-6">
      {/* Step 1: Template + Upload */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Import Buyers from Excel or CSV</CardTitle>
            <CardDescription>
              Upload .xlsx or .csv files up to 4 MB (5,000 rows). Emails are validated and duplicates detected before saving.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="/api/import/template?format=xlsx" download>
                <Download className="h-4 w-4" />
                Excel Template (.xlsx)
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href="/api/import/template?format=csv" download>
                <Download className="h-4 w-4" />
                CSV Template (.csv)
              </a>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) runPreview(dropped);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              dragging
                ? "border-[#2563EB] bg-[#EFF6FF]"
                : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8]"
            }`}
          >
            <Upload className="h-8 w-8 text-[#2563EB]" />
            <p className="mt-3 text-sm font-medium text-[#0F172A]">
              {loadingPreview
                ? "Parsing and validating spreadsheet..."
                : "Drag and drop your .xlsx or .csv file here, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Maximum file size: 4 MB • Required fields: Company Name and Country
            </p>
            <input
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) runPreview(chosen);
              }}
            />
          </label>
        </CardContent>
      </Card>

      {/* Step 2: Mapping, Summary & Preview */}
      {preview && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Total Records</p>
                <p className="mt-1 text-2xl font-semibold text-[#0F172A]">
                  {preview.summary.totalRecords}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#16A34A]">Valid Records</p>
                <p className="mt-1 text-2xl font-semibold text-[#16A34A]">
                  {preview.summary.validRecords}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#D97706]">Duplicate Records</p>
                <p className="mt-1 text-2xl font-semibold text-[#D97706]">
                  {preview.summary.duplicateRecords}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#DC2626]">Invalid Records</p>
                <p className="mt-1 text-2xl font-semibold text-[#DC2626]">
                  {preview.summary.invalidRecords}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Column Mapping ({preview.fileName})</CardTitle>
                <CardDescription>
                  Map spreadsheet headers to LeadBridge buyer fields, then re-validate if adjusted.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingPreview}
                onClick={() => file && runPreview(file, mapping)}
              >
                Re-validate Mapping
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {preview.headers.map((header) => (
                <div
                  key={header}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-2.5"
                >
                  <span className="truncate text-xs font-medium text-[#0F172A]">
                    {header}
                  </span>
                  <Select
                    value={mapping[header] || "__skip__"}
                    onValueChange={(val) =>
                      setMapping((prev) => ({
                        ...prev,
                        [header]: val === "__skip__" ? "" : val,
                      }))
                    }
                  >
                    <SelectTrigger className="h-8 w-44 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__skip__">Skip column</SelectItem>
                      {BUYER_IMPORT_FIELDS.map((field) => (
                        <SelectItem key={field.key} value={field.key}>
                          {field.label}
                          {field.required ? " *" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* First 10 rows preview */}
          <Card>
            <CardHeader>
              <CardTitle>Preview (First 10 Rows)</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Row</TableHead>
                    <TableHead>Validation</TableHead>
                    {preview.headers.slice(0, 6).map((h) => (
                      <TableHead key={h}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.results.slice(0, 10).map((row) => (
                    <TableRow key={row.rowNumber}>
                      <TableCell className="text-xs text-[#64748B]">
                        #{row.rowNumber}
                      </TableCell>
                      <TableCell>
                        {row.status === "valid" && (
                          <Badge variant="success">Valid</Badge>
                        )}
                        {row.status === "duplicate" && (
                          <Badge variant="warning">Duplicate</Badge>
                        )}
                        {row.status === "invalid" && (
                          <Badge variant="destructive">Invalid</Badge>
                        )}
                      </TableCell>
                      {preview.headers.slice(0, 6).map((h) => (
                        <TableCell key={h} className="max-w-[160px] truncate text-xs">
                          {row.raw[h] || "—"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Duplicate & Error Review + Strategy */}
          <Card>
            <CardHeader>
              <CardTitle>Duplicate Handling & Confirmation</CardTitle>
              <CardDescription>
                Existing records are never overwritten unless you explicitly select Update Existing Record or approve them manually.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-sm space-y-1.5">
                <Label>Duplicate Resolution Strategy</Label>
                <Select
                  value={duplicateStrategy}
                  onValueChange={(v) =>
                    setDuplicateStrategy(v as "skip" | "update" | "manual")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip">
                      Skip Duplicate (Recommended)
                    </SelectItem>
                    <SelectItem value="update">
                      Update Existing Record
                    </SelectItem>
                    <SelectItem value="manual">Review Manually</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {duplicateRows.length > 0 && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/60 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                    <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                    Detected {duplicateRows.length} Duplicate / Possible Duplicate Row(s)
                  </p>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                    {duplicateRows.map((dup) => (
                      <div
                        key={dup.rowNumber}
                        className="flex items-center justify-between gap-3 rounded bg-white px-2.5 py-1.5 border border-[#FDE68A]"
                      >
                        <div>
                          <span className="font-semibold">
                            Row #{dup.rowNumber}:
                          </span>{" "}
                          {dup.duplicateReason}
                        </div>
                        {duplicateStrategy === "manual" && (
                          <label className="flex shrink-0 items-center gap-1.5 font-medium text-[#0F172A]">
                            <Checkbox
                              checked={manualApprovedRows.has(dup.rowNumber)}
                              onCheckedChange={(v) => {
                                setManualApprovedRows((prev) => {
                                  const next = new Set(prev);
                                  if (v) next.add(dup.rowNumber);
                                  else next.delete(dup.rowNumber);
                                  return next;
                                });
                              }}
                            />
                            Import anyway
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {invalidRows.length > 0 && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2]/70 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                    <XCircle className="h-4 w-4" />
                    {invalidRows.length} Invalid Row(s) Will Be Skipped
                  </p>
                  <div className="max-h-44 space-y-1 overflow-y-auto text-xs text-[#991B1B]">
                    {invalidRows.map((inv) => (
                      <div key={inv.rowNumber}>
                        <span className="font-semibold">
                          Row #{inv.rowNumber}:
                        </span>{" "}
                        {inv.errors.join("; ")}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3">
                <Button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmImport}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {confirming
                    ? "Importing into PostgreSQL..."
                    : `Confirm Import (${preview.summary.validRecords} Valid Row(s))`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Import Result Summary */}
      {importResult && (
        <Card className="border-[#BBF7D0] bg-[#F0FDF4]/50">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-[#166534]">
                Import Execution Complete
              </CardTitle>
              <CardDescription>
                Records have been persisted into your PostgreSQL buyer database.
              </CardDescription>
            </div>
            {importResult.errorRows.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadErrorReport}
              >
                <Download className="h-4 w-4" />
                Download Error Report ({importResult.errorRows.length})
              </Button>
            )}
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-6 text-xs">
            <div>
              <p className="text-[#64748B]">Total</p>
              <p className="text-base font-semibold">
                {importResult.totalRecords}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Valid</p>
              <p className="text-base font-semibold">
                {importResult.validRecords}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Invalid</p>
              <p className="text-base font-semibold text-[#DC2626]">
                {importResult.invalidRecords}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Duplicates</p>
              <p className="text-base font-semibold text-[#D97706]">
                {importResult.duplicateRecords}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Imported</p>
              <p className="text-base font-semibold text-[#16A34A]">
                {importResult.importedRecords}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Failed</p>
              <p className="text-base font-semibold text-[#DC2626]">
                {importResult.failedRecords}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import History */}
      <Card>
        <CardHeader>
          <CardTitle>Import History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B]">
              No previous imports recorded.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Strategy</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Imported</TableHead>
                  <TableHead>Duplicates</TableHead>
                  <TableHead>Failed</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="flex items-center gap-2 font-medium">
                      <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" />
                      <span>{h.fileName}</span>
                    </TableCell>
                    <TableCell className="capitalize text-xs">
                      {h.duplicateStrategy}
                    </TableCell>
                    <TableCell>{h.totalRecords}</TableCell>
                    <TableCell className="text-[#16A34A] font-medium">
                      {h.importedRecords}
                    </TableCell>
                    <TableCell>{h.duplicateRecords}</TableCell>
                    <TableCell className="text-[#DC2626]">
                      {h.failedRecords}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          h.status === "completed"
                            ? "success"
                            : h.status === "partial"
                              ? "warning"
                              : "destructive"
                        }
                      >
                        {h.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {new Date(h.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
