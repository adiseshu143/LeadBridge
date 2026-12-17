"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookmarkCheck,
  Download,
  Pencil,
  Plus,
  Trash2,
  UserMinus,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { BuyerRecord, SavedListSummary } from "@/types";

export function SavedListsClient() {
  const [lists, setLists] = useState<SavedListSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeList, setActiveList] = useState<SavedListSummary | null>(null);
  const [listBuyers, setListBuyers] = useState<BuyerRecord[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const [renameTarget, setRenameTarget] = useState<SavedListSummary | null>(
    null
  );
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SavedListSummary | null>(
    null
  );

  const loadLists = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/lists");
      const json = await res.json();
      if (json.success && json.data?.items) {
        setLists(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLists();
  }, []);

  const openListDetails = async (list: SavedListSummary) => {
    setActiveList(list);
    try {
      const res = await fetch(`/api/lists/${list.id}`);
      const json = await res.json();
      if (json.success && json.data?.buyers) {
        setListBuyers(json.data.buyers);
      }
    } catch {
      toast.error("Failed to load list members.");
    }
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Could not create list.");
        return;
      }
      toast.success("Saved list created.");
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      loadLists();
    } catch {
      toast.error("Unable to create saved list.");
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    try {
      const res = await fetch(`/api/lists/${renameTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Rename failed.");
        return;
      }
      toast.success("List renamed.");
      if (activeList?.id === renameTarget.id) {
        setActiveList({ ...activeList, name: renameValue.trim() });
      }
      setRenameTarget(null);
      loadLists();
    } catch {
      toast.error("Unable to rename list.");
    }
  };

  const handleDeleteList = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/lists/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Delete failed.");
        return;
      }
      toast.success("Saved list deleted (buyer records preserved).");
      if (activeList?.id === deleteTarget.id) {
        setActiveList(null);
        setListBuyers([]);
      }
      setDeleteTarget(null);
      loadLists();
    } catch {
      toast.error("Unable to delete saved list.");
    }
  };

  const handleRemoveBuyer = async (buyerId: string) => {
    if (!activeList) return;
    try {
      const res = await fetch(`/api/lists/${activeList.id}/buyers`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerIds: [buyerId] }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to remove buyer.");
        return;
      }
      toast.success("Removed buyer from list.");
      setListBuyers((prev) => prev.filter((b) => b.id !== buyerId));
      loadLists();
    } catch {
      toast.error("Unable to remove buyer from list.");
    }
  };

  const handleExportList = async (list: SavedListSummary) => {
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "xlsx",
          mode: "list",
          listId: list.id,
        }),
      });
      if (!res.ok) {
        toast.error("Export failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LeadBridge_${list.name.replace(/[^a-zA-Z0-9]+/g, "_")}_${new Date().toISOString().split("T")[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported "${list.name}".`);
    } catch {
      toast.error("Export failed.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">Saved Lists</h2>
          <p className="text-sm text-[#64748B]">
            Segment buyers into campaign-ready lists without duplicating records.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Create List
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Lists Column */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Your Lists ({lists.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <p className="text-xs text-[#64748B]">Loading saved lists...</p>
            ) : lists.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
                No saved lists yet. Create a list such as &ldquo;USA IT Buyers&rdquo; or &ldquo;Verified Buyers&rdquo;.
              </div>
            ) : (
              lists.map((list) => {
                const selected = activeList?.id === list.id;
                return (
                  <div
                    key={list.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      selected
                        ? "border-[#2563EB] bg-[#EFF6FF]/60"
                        : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openListDetails(list)}
                        className="flex-1 text-left"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">
                          {list.name}
                        </p>
                        {list.description && (
                          <p className="mt-0.5 text-xs text-[#64748B] line-clamp-2">
                            {list.description}
                          </p>
                        )}
                      </button>
                      <Badge variant="secondary">{list.buyerCount}</Badge>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleExportList(list)}
                        disabled={list.buyerCount === 0}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRenameTarget(list);
                          setRenameValue(list.name);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteTarget(list)}
                        className="text-[#DC2626] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Active List Members */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>
                {activeList ? activeList.name : "Select a List"}
              </CardTitle>
              <CardDescription>
                {activeList
                  ? `${listBuyers.length} buyer(s) in this list`
                  : "Choose a saved list on the left to inspect or export its buyers."}
              </CardDescription>
            </div>
            {activeList && (
              <Button asChild size="sm" variant="outline">
                <Link href="/buyers">Add Buyers from CRM</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {!activeList ? (
              <div className="flex flex-col items-center justify-center py-14 text-center px-4">
                <BookmarkCheck className="h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 text-sm font-medium text-[#0F172A]">
                  No list selected
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Click any saved list to view members, remove entries, or export to Excel.
                </p>
              </div>
            ) : listBuyers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                This list currently has no buyers. Go to{" "}
                <Link href="/buyers" className="text-[#2563EB] hover:underline">
                  All Buyers
                </Link>{" "}
                to select buyers and add them to this list.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listBuyers.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <Link
                          href={`/buyers/${b.id}`}
                          className="font-medium text-[#0F172A] hover:text-[#2563EB]"
                        >
                          {b.companyName}
                        </Link>
                      </TableCell>
                      <TableCell>{b.contactName || "—"}</TableCell>
                      <TableCell className="text-xs">
                        {b.businessEmail || "—"}
                      </TableCell>
                      <TableCell>{b.country}</TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRemoveBuyer(b.id)}
                          className="text-[#DC2626]"
                        >
                          <UserMinus className="h-4 w-4" />
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create List Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Saved List</DialogTitle>
            <DialogDescription>
              Example: USA IT Buyers, Verified Buyers, High Priority Leads
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateList} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="listName">List Name</Label>
              <Input
                id="listName"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. USA IT Buyers"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="listDesc">Description (Optional)</Label>
              <Textarea
                id="listDesc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Target criteria or outreach campaign notes..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create List</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename List Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => !open && setRenameTarget(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Saved List</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRename} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="renameInput">New List Name</Label>
              <Input
                id="renameInput"
                required
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Name</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete List Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Saved List"
        description={`Delete "${deleteTarget?.name}"? Buyer records inside this list will NOT be deleted from your database.`}
        confirmLabel="Delete List"
        onConfirm={handleDeleteList}
      />
    </div>
  );
}
