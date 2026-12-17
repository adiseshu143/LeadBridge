"use client";

import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import {
  ALL_COUNTRIES,
  EXPORT_FORMATS,
  INDUSTRIES,
  LEAD_STATUSES,
  VERIFICATION_STATUSES,
} from "@/constants/buyers";
import { EXPORTABLE_COLUMNS } from "@/lib/export/generator";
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
import { Input } from "@/components/ui/input";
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
import type { BuyerRecord, ExportFormat, SavedListSummary } from "@/types";

interface ExportHistoryItem {
  id: string;
  fileName: string;
  format: string;
  recordCount: number;
  appliedFilters: Record<string, unknown>;
  createdAt: string;
}

export function ExportClient({
  defaultFormat = "xlsx",
}: {
  defaultFormat?: ExportFormat;
}) {
  const [mode, setMode] = useState<
    "all" | "filtered" | "country" | "industry" | "verified" | "list" | "date_range"
  >("all");
  const [format, setFormat] = useState<ExportFormat>(defaultFormat);
  const [country, setCountry] = useState("all");
  const [industry, setIndustry] = useState("all");
  const [leadStatus, setLeadStatus] = useState("all");
  const [verificationStatus, setVerificationStatus] = useState("all");
  const [listId, setListId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [splitByCountry, setSplitByCountry] = useState(false);

  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    EXPORTABLE_COLUMNS.slice(0, 13).map((c) => String(c.key))
  );

  const [savedLists, setSavedLists] = useState<SavedListSummary[]>([]);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewBuyers, setPreviewBuyers] = useState<BuyerRecord[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [history, setHistory] = useState<ExportHistoryItem[]>([]);

  const loadHistory = () => {
    fetch("/api/export/history")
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
    fetch("/api/lists")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.items) {
          setSavedLists(json.data.items);
        }
      })
      .catch(() => undefined);
  }, []);

  const buildPayload = (previewOnly: boolean) => ({
    format,
    mode,
    country: mode === "country" || mode === "filtered" ? country : undefined,
    industry: mode === "industry" || mode === "filtered" ? industry : undefined,
    leadStatus: mode === "filtered" ? leadStatus : undefined,
    verificationStatus:
      mode === "verified"
        ? "Verified"
        : mode === "filtered"
          ? verificationStatus
          : undefined,
    listId: mode === "list" && listId ? listId : undefined,
    dateFrom: mode === "date_range" || mode === "filtered" ? dateFrom : undefined,
    dateTo: mode === "date_range" || mode === "filtered" ? dateTo : undefined,
    columns: selectedColumns,
    splitByCountry: format === "xlsx" ? splitByCountry : false,
    previewOnly,
  });

  const refreshPreview = async () => {
    if (mode === "list" && !listId) {
      setPreviewCount(0);
      setPreviewBuyers([]);
      return;
    }
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(true)),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setPreviewCount(json.data.totalCount);
        setPreviewBuyers(json.data.preview);
      }
    } catch {
      // Ignore transient preview errors
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    refreshPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, country, industry, leadStatus, verificationStatus, listId, dateFrom, dateTo]);

  const handleDownloadExport = async () => {
    if (selectedColumns.length === 0) {
      toast.error("Select at least one column to export.");
      return;
    }
    if (mode === "list" && !listId) {
      toast.error("Select a saved list to export.");
      return;
    }
    setExporting(true);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(false)),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast.error(err?.message || "Export failed.");
        return;
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/);
      const filename =
        filenameMatch?.[1] ||
        `LeadBridge_Buyers_${new Date().toISOString().split("T")[0]}.${format}`;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      toast.success(`Downloaded ${filename}`);
      loadHistory();
    } catch {
      toast.error("Failed to generate export file.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Export Options */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Configure Export</CardTitle>
            <CardDescription>
              Select buyer segment, file format (.xlsx, .csv, .json), and output columns.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Export Scope</Label>
                <Select
                  value={mode}
                  onValueChange={(v) => setMode(v as typeof mode)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Export All Buyers</SelectItem>
                    <SelectItem value="filtered">
                      Export Filtered Buyers
                    </SelectItem>
                    <SelectItem value="country">Export by Country</SelectItem>
                    <SelectItem value="industry">Export by Industry</SelectItem>
                    <SelectItem value="verified">
                      Export Verified Buyers
                    </SelectItem>
                    <SelectItem value="list">Export Saved List</SelectItem>
                    <SelectItem value="date_range">
                      Export by Date Range
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Export Format</Label>
                <Select
                  value={format}
                  onValueChange={(v) => setFormat(v as ExportFormat)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPORT_FORMATS.map((fmt) => (
                      <SelectItem key={fmt} value={fmt}>
                        {fmt === "xlsx"
                          ? "Excel (.xlsx)"
                          : fmt === "csv"
                            ? "CSV (.csv)"
                            : "JSON (.json)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(mode === "country" || mode === "filtered") && (
                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Countries</SelectItem>
                      {ALL_COUNTRIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(mode === "industry" || mode === "filtered") && (
                <div className="space-y-1.5">
                  <Label>Industry</Label>
                  <Select value={industry} onValueChange={setIndustry}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Industries</SelectItem>
                      {INDUSTRIES.map((ind) => (
                        <SelectItem key={ind} value={ind}>
                          {ind}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {mode === "filtered" && (
                <>
                  <div className="space-y-1.5">
                    <Label>Lead Status</Label>
                    <Select value={leadStatus} onValueChange={setLeadStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        {LEAD_STATUSES.map((ls) => (
                          <SelectItem key={ls} value={ls}>
                            {ls}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Verification Status</Label>
                    <Select
                      value={verificationStatus}
                      onValueChange={setVerificationStatus}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Verification</SelectItem>
                        {VERIFICATION_STATUSES.map((vs) => (
                          <SelectItem key={vs} value={vs}>
                            {vs}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {mode === "list" && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Saved List</Label>
                  <Select value={listId} onValueChange={setListId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a saved list" />
                    </SelectTrigger>
                    <SelectContent>
                      {savedLists.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name} ({l.buyerCount} buyers)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(mode === "date_range" || mode === "filtered") && (
                <>
                  <div className="space-y-1.5">
                    <Label>Date From</Label>
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date To</Label>
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>

            {format === "xlsx" && (
              <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A]">
                <Checkbox
                  checked={splitByCountry}
                  onCheckedChange={(v) => setSplitByCountry(Boolean(v))}
                />
                Create separate Excel worksheets by country
              </label>
            )}

            {/* Column Selector */}
            <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center justify-between">
                <Label>
                  Columns to Include ({selectedColumns.length}/
                  {EXPORTABLE_COLUMNS.length})
                </Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setSelectedColumns(
                        EXPORTABLE_COLUMNS.map((c) => String(c.key))
                      )
                    }
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setSelectedColumns([
                        "companyName",
                        "country",
                        "contactName",
                        "businessEmail",
                      ])
                    }
                  >
                    Reset Minimal
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {EXPORTABLE_COLUMNS.map((col) => {
                  const keyStr = String(col.key);
                  const checked = selectedColumns.includes(keyStr);
                  return (
                    <label
                      key={keyStr}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-[#E2E8F0] px-2.5 py-1.5 text-xs hover:bg-[#F8FAFC]"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) =>
                          setSelectedColumns((prev) =>
                            v
                              ? [...prev, keyStr]
                              : prev.filter((item) => item !== keyStr)
                          )
                        }
                      />
                      <span className="truncate">{col.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Export Summary & Trigger */}
        <Card>
          <CardHeader>
            <CardTitle>Export Summary</CardTitle>
            <CardDescription>Live count of matching buyers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Matching Records</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F172A]">
                {loadingPreview ? "..." : (previewCount ?? 0).toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Format: <span className="uppercase font-medium">{format}</span>
              </p>
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={exporting || (previewCount ?? 0) === 0}
              onClick={handleDownloadExport}
            >
              <Download className="h-4 w-4" />
              {exporting ? "Generating File..." : "Download Export"}
            </Button>

            {previewBuyers.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#64748B]">
                  Sample Records ({Math.min(5, previewBuyers.length)})
                </p>
                <div className="space-y-1.5">
                  {previewBuyers.slice(0, 5).map((b) => (
                    <div
                      key={b.id}
                      className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <p className="truncate font-medium text-[#0F172A]">
                        {b.companyName}
                      </p>
                      <p className="truncate text-[#64748B]">
                        {[b.contactName, b.businessEmail, b.country]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Export History */}
      <Card>
        <CardHeader>
          <CardTitle>Export History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B]">
              No exports generated yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Export Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((exp) => (
                  <TableRow key={exp.id}>
                    <TableCell className="flex items-center gap-2 font-medium">
                      <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" />
                      <span>{exp.fileName}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase">
                        {exp.format}
                      </Badge>
                    </TableCell>
                    <TableCell>{exp.recordCount}</TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {new Date(exp.createdAt).toLocaleString()}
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
