"use client";

import React, { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const ACTIVITY_TYPES = [
  "Buyer Created",
  "Buyer Updated",
  "Buyer Deleted",
  "Buyers Imported",
  "Buyers Exported",
  "API Search Performed",
  "Saved List Created",
  "Buyer Verification Updated",
];

interface ActivityItem {
  id: string;
  activityType: string;
  recordCount: number;
  description: string;
  createdAt: string;
}

export function ActivityClient() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [type, setType] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/activity?type=${encodeURIComponent(type)}&page=${page}&limit=20`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setItems(json.data.items);
          setTotal(json.data.total);
          setTotalPages(json.data.totalPages);
        }
      })
      .finally(() => setLoading(false));
  }, [type, page]);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#2563EB]" />
          Activity History ({total})
        </CardTitle>
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Activity Types</SelectItem>
            {ACTIVITY_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">
            Loading activity logs...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#64748B]">
            No activity recorded yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Activity Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Records</TableHead>
                <TableHead>Date and Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Badge variant="outline">{item.activityType}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">{item.description}</TableCell>
                  <TableCell className="text-xs font-medium">
                    {item.recordCount}
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {new Date(item.createdAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
