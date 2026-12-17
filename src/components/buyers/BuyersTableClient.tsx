"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  BookmarkPlus,
  Check,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALL_COUNTRIES,
  INDUSTRIES,
  LEAD_STATUSES,
  PAGINATION_SIZES,
  VERIFICATION_STATUSES,
} from "@/constants/buyers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BuyerRecord, SavedListSummary } from "@/types";

interface BuyersTableClientProps {
  defaultPageSize?: number;
}

export function BuyersTableClient({
  defaultPageSize = 25,
}: BuyersTableClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [buyers, setBuyers] = useState<BuyerRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") ?? ""
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    searchParams.get("search") ?? ""
  );
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [industry, setIndustry] = useState("all");
  const [leadStatus, setLeadStatus] = useState("all");
  const [verificationStatus, setVerificationStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(defaultPageSize);

  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const [savedLists, setSavedLists] = useState<SavedListSummary[]>([]);
  const [addToListOpen, setAddToListOpen] = useState(false);
  const [targetListId, setTargetListId] = useState("");
  const [targetBuyerIdsForList, setTargetBuyerIdsForList] = useState<string[]>(
    []
  );

  const [deleteConfirmIds, setDeleteConfirmIds] = useState<string[] | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const [bulkLeadStatus, setBulkLeadStatus] = useState("Contacted");

  const [drawerBuyer, setDrawerBuyer] = useState<BuyerRecord | null>(null);

  // Sync URL search param if user searches from global top bar
  useEffect(() => {
    const q = searchParams.get("search") ?? "";
    setSearchInput(q);
    setDebouncedSearch(q);
    setPage(1);
  }, [searchParams]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchBuyers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (selectedCountries.length > 0)
        params.set("countries", selectedCountries.join(","));
      if (industry !== "all") params.set("industry", industry);
      if (leadStatus !== "all") params.set("leadStatus", leadStatus);
      if (verificationStatus !== "all")
        params.set("verificationStatus", verificationStatus);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await fetch(`/api/buyers?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to load buyers.");
        return;
      }
      setBuyers(json.data.items);
      setTotal(json.data.total);
      setTotalPages(json.data.totalPages);
      setRowSelection({});
    } catch {
      toast.error("Unable to fetch buyers.");
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    selectedCountries,
    industry,
    leadStatus,
    verificationStatus,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
    page,
    limit,
  ]);

  useEffect(() => {
    fetchBuyers();
  }, [fetchBuyers]);

  useEffect(() => {
    fetch("/api/lists")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.items) {
          setSavedLists(json.data.items);
        }
      })
      .catch(() => undefined);
  }, []);

  const selectedIds = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((idx) => rowSelection[idx])
        .map((idx) => buyers[Number(idx)]?.id)
        .filter((id): id is string => Boolean(id)),
    [rowSelection, buyers]
  );

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
    setPage(1);
  };

  const handleCopyEmail = async (email: string) => {
    await navigator.clipboard.writeText(email);
    toast.success(`Copied ${email}`);
  };

  const handleStatusChange = async (buyerId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/buyers/${buyerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadStatus: newStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Status update failed.");
        return;
      }
      toast.success(`Updated status to ${newStatus}`);
      fetchBuyers();
    } catch {
      toast.error("Failed to update buyer status.");
    }
  };

  const handleBulkStatusUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await fetch("/api/buyers/bulk-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedIds,
          leadStatus: bulkLeadStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Bulk update failed.");
        return;
      }
      toast.success(json.message);
      setBulkStatusOpen(false);
      fetchBuyers();
    } catch {
      toast.error("Failed to perform bulk status update.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmIds || deleteConfirmIds.length === 0) return;
    setDeleting(true);
    try {
      if (deleteConfirmIds.length === 1) {
        const res = await fetch(`/api/buyers/${deleteConfirmIds[0]}`, {
          method: "DELETE",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          toast.error(json.message || "Failed to delete buyer.");
          return;
        }
      } else {
        const res = await fetch("/api/buyers/bulk-delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: deleteConfirmIds }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          toast.error(json.message || "Failed to delete selected buyers.");
          return;
        }
      }
      toast.success("Buyer record(s) deleted.");
      setDeleteConfirmIds(null);
      fetchBuyers();
    } catch {
      toast.error("Delete operation failed.");
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkExport = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "xlsx",
          mode: "selected",
          ids: selectedIds,
        }),
      });
      if (!res.ok) {
        toast.error("Failed to export selected buyers.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LeadBridge_Selected_Buyers_${new Date().toISOString().split("T")[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${selectedIds.length} buyer(s).`);
    } catch {
      toast.error("Export failed.");
    }
  };

  const handleAddToSavedList = async () => {
    if (!targetListId || targetBuyerIdsForList.length === 0) return;
    try {
      const res = await fetch(`/api/lists/${targetListId}/buyers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerIds: targetBuyerIdsForList }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to add to saved list.");
        return;
      }
      toast.success(json.message);
      setAddToListOpen(false);
    } catch {
      toast.error("Unable to add buyers to list.");
    }
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCountries([]);
    setIndustry("all");
    setLeadStatus("all");
    setVerificationStatus("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    router.replace("/buyers");
  };

  const columns: ColumnDef<BuyerRecord>[] = useMemo(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(Boolean(value))
            }
            aria-label="Select all rows"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={`Select ${row.original.companyName}`}
          />
        ),
        enableHiding: false,
      },
      {
        accessorKey: "companyName",
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("companyName")}
            className="inline-flex items-center gap-1 hover:text-[#0F172A]"
          >
            Company Name <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const b = row.original;
          return (
            <div className="min-w-[180px]">
              <button
                type="button"
                onClick={() => setDrawerBuyer(b)}
                className="block text-left font-medium text-[#0F172A] hover:text-[#2563EB]"
              >
                {b.companyName}
              </button>
              {b.companyWebsite && (
                <a
                  href={b.companyWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#2563EB]"
                >
                  <span className="max-w-[170px] truncate">
                    {b.normalizedDomain || b.companyWebsite}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "contactName",
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("contactName")}
            className="inline-flex items-center gap-1 hover:text-[#0F172A]"
          >
            Contact Person <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-[#0F172A]">
            {row.original.contactName || "—"}
          </span>
        ),
      },
      {
        accessorKey: "designation",
        header: "Designation",
        cell: ({ row }) => (
          <span className="block max-w-[160px] truncate text-[#64748B]">
            {row.original.designation || "—"}
          </span>
        ),
      },
      {
        accessorKey: "businessEmail",
        header: "Business Email",
        cell: ({ row }) => {
          const email = row.original.businessEmail;
          if (!email) return <span className="text-[#94A3B8]">—</span>;
          return (
            <div className="flex items-center gap-1.5">
              <span className="max-w-[200px] truncate text-xs text-[#0F172A]">
                {email}
              </span>
              <button
                type="button"
                onClick={() => handleCopyEmail(email)}
                className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                title="Copy business email"
                aria-label={`Copy ${email}`}
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        },
      },
      {
        accessorKey: "country",
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("country")}
            className="inline-flex items-center gap-1 hover:text-[#0F172A]"
          >
            Country <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{row.original.country}</span>
        ),
      },
      {
        accessorKey: "industry",
        header: "Industry",
        cell: ({ row }) => (
          <span className="block max-w-[160px] truncate text-[#64748B]">
            {row.original.industry || "—"}
          </span>
        ),
      },
      {
        accessorKey: "dataSource",
        header: "Source",
        cell: ({ row }) => (
          <Badge variant="outline" className="whitespace-nowrap">
            {row.original.dataSource}
          </Badge>
        ),
      },
      {
        accessorKey: "verificationStatus",
        header: "Verification",
        cell: ({ row }) => {
          const v = row.original.verificationStatus;
          return (
            <Badge
              variant={
                v === "Verified"
                  ? "success"
                  : v === "Invalid"
                    ? "destructive"
                    : "warning"
              }
            >
              {v}
            </Badge>
          );
        },
      },
      {
        accessorKey: "leadStatus",
        header: "Lead Status",
        cell: ({ row }) => (
          <Badge variant="secondary">{row.original.leadStatus}</Badge>
        ),
      },
      {
        accessorKey: "createdAt",
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort("createdAt")}
            className="inline-flex items-center gap-1 hover:text-[#0F172A]"
          >
            Created <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-[#64748B]">
            {new Date(row.original.createdAt).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableHiding: false,
        cell: ({ row }) => {
          const buyer = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Row actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setDrawerBuyer(buyer)}>
                  <Eye className="h-4 w-4 text-[#64748B]" />
                  <span>View Details</span>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/buyers/${buyer.id}`}>
                    <Pencil className="h-4 w-4 text-[#64748B]" />
                    <span>Edit Buyer</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setTargetBuyerIdsForList([buyer.id]);
                    setAddToListOpen(true);
                  }}
                >
                  <BookmarkPlus className="h-4 w-4 text-[#64748B]" />
                  <span>Add to Saved List</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {LEAD_STATUSES.slice(0, 5).map((statusOption) => (
                  <DropdownMenuItem
                    key={statusOption}
                    onClick={() => handleStatusChange(buyer.id, statusOption)}
                  >
                    <Check
                      className={`h-3.5 w-3.5 ${
                        buyer.leadStatus === statusOption
                          ? "opacity-100 text-[#2563EB]"
                          : "opacity-0"
                      }`}
                    />
                    <span>Status: {statusOption}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setDeleteConfirmIds([buyer.id])}
                  className="text-[#DC2626] focus:text-[#DC2626]"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Buyer</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortBy, sortDir]
  );

  const table = useReactTable({
    data: buyers,
    columns,
    state: {
      rowSelection,
      columnVisibility,
    },
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: totalPages,
  });

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    selectedCountries.length > 0 ||
    industry !== "all" ||
    leadStatus !== "all" ||
    verificationStatus !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search company, contact, email, domain..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowFilters((p) => !p)}
              >
                <Filter className="h-4 w-4" />
                Filters
                {hasActiveFilters && (
                  <span className="ml-1 rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] text-white">
                    Active
                  </span>
                )}
              </Button>

              <div className="relative">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowColumnMenu((p) => !p)}
                >
                  <Columns3 className="h-4 w-4" />
                  Columns
                </Button>
                {showColumnMenu && (
                  <div className="absolute right-0 z-30 mt-2 w-52 rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-lg">
                    <p className="px-2 py-1 text-xs font-semibold text-[#64748B]">
                      Visible Columns
                    </p>
                    {table
                      .getAllColumns()
                      .filter((col) => col.getCanHide())
                      .map((col) => (
                        <label
                          key={col.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-[#F8FAFC]"
                        >
                          <Checkbox
                            checked={col.getIsVisible()}
                            onCheckedChange={(v) =>
                              col.toggleVisibility(Boolean(v))
                            }
                          />
                          <span className="capitalize">
                            {col.id.replace(/([A-Z])/g, " $1")}
                          </span>
                        </label>
                      ))}
                  </div>
                )}
              </div>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                >
                  <X className="h-4 w-4" />
                  Clear filters
                </Button>
              )}

              <Button asChild size="sm">
                <Link href="/buyers/new">
                  <Plus className="h-4 w-4" />
                  Add Buyer
                </Link>
              </Button>
            </div>
          </div>

          {/* Expandable Filters */}
          {showFilters && (
            <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2 lg:grid-cols-6">
              {/* Multi-Country Picker */}
              <div className="relative space-y-1">
                <Label>Countries ({selectedCountries.length})</Label>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-between font-normal"
                  onClick={() => setShowCountryPicker((p) => !p)}
                >
                  <span className="truncate">
                    {selectedCountries.length === 0
                      ? "All Countries"
                      : selectedCountries.join(", ")}
                  </span>
                </Button>
                {showCountryPicker && (
                  <div className="absolute left-0 z-30 mt-1 max-h-60 w-64 overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-lg">
                    {ALL_COUNTRIES.map((c) => {
                      const checked = selectedCountries.includes(c);
                      return (
                        <label
                          key={c}
                          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-[#F8FAFC]"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) => {
                              setPage(1);
                              setSelectedCountries((prev) =>
                                v ? [...prev, c] : prev.filter((x) => x !== c)
                              );
                            }}
                          />
                          <span>{c}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <Label>Industry</Label>
                <Select
                  value={industry}
                  onValueChange={(v) => {
                    setIndustry(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Industries" />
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

              <div className="space-y-1">
                <Label>Verification Status</Label>
                <Select
                  value={verificationStatus}
                  onValueChange={(v) => {
                    setVerificationStatus(v);
                    setPage(1);
                  }}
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

              <div className="space-y-1">
                <Label>Lead Status</Label>
                <Select
                  value={leadStatus}
                  onValueChange={(v) => {
                    setLeadStatus(v);
                    setPage(1);
                  }}
                >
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

              <div className="space-y-1">
                <Label>Created From</Label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label>Created To</Label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
          )}

          {/* Bulk Action Bar */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5">
              <span className="text-xs font-semibold text-[#1D4ED8]">
                {selectedIds.length} buyer(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleBulkExport}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Selected
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setBulkStatusOpen(true)}
                >
                  Update Status
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTargetBuyerIdsForList(selectedIds);
                    setAddToListOpen(true);
                  }}
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Add to List
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => setDeleteConfirmIds(selectedIds)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </div>
          ) : buyers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
              <p className="text-base font-semibold text-[#0F172A]">
                No buyers match your current view
              </p>
              <p className="mt-1 max-w-md text-xs text-[#64748B]">
                {hasActiveFilters
                  ? "Try clearing some filters or adjusting your search keywords."
                  : "Add your first international buyer manually, import an Excel/CSV file, or use Buyer Discovery."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Clear Filters
                  </Button>
                )}
                <Button asChild size="sm">
                  <Link href="/buyers/new">Add Buyer</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/import">Import Excel / CSV</Link>
                </Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
            <div>
              Showing{" "}
              <span className="font-medium text-[#0F172A]">
                {total === 0 ? 0 : (page - 1) * limit + 1}
              </span>{" "}
              to{" "}
              <span className="font-medium text-[#0F172A]">
                {Math.min(page * limit, total)}
              </span>{" "}
              of <span className="font-medium text-[#0F172A]">{total}</span>{" "}
              buyers
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span>Rows:</span>
                <Select
                  value={String(limit)}
                  onValueChange={(v) => {
                    setLimit(Number(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 w-[72px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGINATION_SIZES.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="px-2">
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Detail Drawer */}
      <Dialog
        open={Boolean(drawerBuyer)}
        onOpenChange={(open) => !open && setDrawerBuyer(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {drawerBuyer && (
            <>
              <DialogHeader>
                <DialogTitle>{drawerBuyer.companyName}</DialogTitle>
                <DialogDescription>
                  {[drawerBuyer.industry, drawerBuyer.city, drawerBuyer.country]
                    .filter(Boolean)
                    .join(" • ")}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-[#E2E8F0] p-3 space-y-1.5">
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    Contact Details
                  </p>
                  <p>
                    <span className="text-[#64748B]">Name:</span>{" "}
                    {drawerBuyer.contactName || "—"}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Role:</span>{" "}
                    {drawerBuyer.designation || "—"}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Email:</span>{" "}
                    {drawerBuyer.businessEmail || "—"}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Phone:</span>{" "}
                    {drawerBuyer.businessPhone || "—"}
                  </p>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] p-3 space-y-1.5">
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    Status & Attribution
                  </p>
                  <p>
                    <span className="text-[#64748B]">Verification:</span>{" "}
                    {drawerBuyer.verificationStatus}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Lead Status:</span>{" "}
                    {drawerBuyer.leadStatus}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Priority:</span>{" "}
                    {drawerBuyer.priority}
                  </p>
                  <p>
                    <span className="text-[#64748B]">Source:</span>{" "}
                    {drawerBuyer.dataSource}
                  </p>
                </div>

                {drawerBuyer.requirementTitle && (
                  <div className="rounded-lg border border-[#E2E8F0] p-3 sm:col-span-2">
                    <p className="text-xs font-semibold uppercase text-[#64748B]">
                      Business Requirement
                    </p>
                    <p className="mt-1 font-medium text-[#0F172A]">
                      {drawerBuyer.requirementTitle}
                    </p>
                    {drawerBuyer.requirementDescription && (
                      <p className="mt-1 text-xs text-[#64748B]">
                        {drawerBuyer.requirementDescription}
                      </p>
                    )}
                  </div>
                )}

                {drawerBuyer.notes && (
                  <div className="rounded-lg border border-[#E2E8F0] p-3 sm:col-span-2">
                    <p className="text-xs font-semibold uppercase text-[#64748B]">
                      Notes
                    </p>
                    <p className="mt-1 text-xs text-[#0F172A] whitespace-pre-wrap">
                      {drawerBuyer.notes}
                    </p>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDrawerBuyer(null)}
                >
                  Close
                </Button>
                <Button asChild>
                  <Link href={`/buyers/${drawerBuyer.id}`}>
                    Open Full Profile & Edit
                  </Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Status Dialog */}
      <Dialog open={bulkStatusOpen} onOpenChange={setBulkStatusOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Lead Status</DialogTitle>
            <DialogDescription>
              Apply a new status to {selectedIds.length} selected buyer(s).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Lead Status</Label>
            <Select value={bulkLeadStatus} onValueChange={setBulkLeadStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBulkStatusOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleBulkStatusUpdate}>
              Apply Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add to Saved List Dialog */}
      <Dialog open={addToListOpen} onOpenChange={setAddToListOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add to Saved List</DialogTitle>
            <DialogDescription>
              Add {targetBuyerIdsForList.length} buyer(s) to an organized list.
            </DialogDescription>
          </DialogHeader>
          {savedLists.length === 0 ? (
            <div className="space-y-3 py-2 text-xs text-[#64748B]">
              <p>You have not created any saved lists yet.</p>
              <Button asChild size="sm">
                <Link href="/lists">Create a Saved List</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Choose Saved List</Label>
              <Select value={targetListId} onValueChange={setTargetListId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a list" />
                </SelectTrigger>
                <SelectContent>
                  {savedLists.map((list) => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name} ({list.buyerCount})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddToListOpen(false)}
            >
              Cancel
            </Button>
            {savedLists.length > 0 && (
              <Button
                type="button"
                disabled={!targetListId}
                onClick={handleAddToSavedList}
              >
                Add to List
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteConfirmIds)}
        onOpenChange={(open) => !open && setDeleteConfirmIds(null)}
        title="Delete Buyer Record(s)"
        description={`Are you sure you want to delete ${
          deleteConfirmIds?.length ?? 0
        } buyer record(s)? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
