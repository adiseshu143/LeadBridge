"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Trash2 } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BuyerForm } from "@/components/forms/BuyerForm";
import type { BuyerRecord } from "@/types";

interface BuyerDetailClientProps {
  initialBuyer: BuyerRecord;
  activities: Array<{
    id: string;
    activityType: string;
    description: string;
    createdAt: string | Date;
  }>;
  lists: Array<{ id: string; name: string }>;
}

export function BuyerDetailClient({
  initialBuyer,
  activities,
  lists,
}: BuyerDetailClientProps) {
  const router = useRouter();
  const [buyer, setBuyer] = useState(initialBuyer);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/buyers/${buyer.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Delete failed.");
        return;
      }
      toast.success("Buyer deleted.");
      router.push("/buyers");
      router.refresh();
    } catch {
      toast.error("Unable to delete buyer.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/buyers">
              <ArrowLeft className="h-4 w-4" />
              Back to Buyers
            </Link>
          </Button>
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              {buyer.companyName}
            </h2>
            <p className="text-xs text-[#64748B]">
              {[buyer.industry, buyer.city, buyer.country]
                .filter(Boolean)
                .join(" • ")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              buyer.verificationStatus === "Verified"
                ? "success"
                : buyer.verificationStatus === "Invalid"
                  ? "destructive"
                  : "warning"
            }
          >
            {buyer.verificationStatus}
          </Badge>
          <Badge variant="secondary">{buyer.leadStatus}</Badge>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="edit">Edit Buyer</TabsTrigger>
          <TabsTrigger value="activity">
            Activity ({activities.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <span className="text-[#64748B]">Website:</span>{" "}
                  {buyer.companyWebsite ? (
                    <a
                      href={buyer.companyWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
                    >
                      {buyer.companyWebsite}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    "—"
                  )}
                </p>
                <p>
                  <span className="text-[#64748B]">Industry:</span>{" "}
                  {buyer.industry || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Company Size:</span>{" "}
                  {buyer.companySize || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Business Type:</span>{" "}
                  {buyer.businessType || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Location:</span>{" "}
                  {[buyer.city, buyer.state, buyer.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Business Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <span className="text-[#64748B]">Contact Person:</span>{" "}
                  {buyer.contactName || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Designation:</span>{" "}
                  {buyer.designation || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Department:</span>{" "}
                  {buyer.department || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Email:</span>{" "}
                  {buyer.businessEmail || "—"}
                </p>
                <p>
                  <span className="text-[#64748B]">Phone:</span>{" "}
                  {buyer.businessPhone || "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Requirements & Notes</CardTitle>
              <CardDescription>
                Source: {buyer.dataSource} • Priority: {buyer.priority}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <span className="text-[#64748B]">Requirement Title:</span>{" "}
                {buyer.requirementTitle || "—"}
              </p>
              <p>
                <span className="text-[#64748B]">Required Skills:</span>{" "}
                {buyer.requiredSkills || "—"}
              </p>
              <p>
                <span className="text-[#64748B]">Budget / Openings:</span>{" "}
                {buyer.expectedBudget
                  ? `${buyer.currency ?? "USD"} ${buyer.expectedBudget}`
                  : "—"}{" "}
                {buyer.openings ? `• ${buyer.openings} openings` : ""}
              </p>
              {buyer.requirementDescription && (
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">
                    {buyer.requirementDescription}
                  </p>
                </div>
              )}
              {buyer.notes && (
                <div>
                  <p className="text-xs font-medium text-[#64748B]">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap">{buyer.notes}</p>
                </div>
              )}
              {lists.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs text-[#64748B]">Saved Lists:</span>
                  {lists.map((l) => (
                    <Badge key={l.id} variant="outline">
                      {l.name}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="edit">
          <BuyerForm
            mode="edit"
            initialData={buyer}
            onSuccess={(updated) => {
              setBuyer(updated);
              router.refresh();
            }}
          />
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Buyer Activity History</CardTitle>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No activity recorded for this buyer yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {activities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#0F172A]">
                          {act.activityType}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {act.description}
                        </p>
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {new Date(act.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Buyer"
        description={`Delete ${buyer.companyName}? This action cannot be undone.`}
        confirmLabel="Delete Buyer"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
