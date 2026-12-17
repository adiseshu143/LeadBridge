"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ALL_COUNTRIES,
  BUSINESS_TYPES,
  COMPANY_SIZES,
  CURRENCIES,
  DATA_SOURCES,
  DESIGNATIONS,
  HIRING_TYPES,
  INDUSTRIES,
  LEAD_STATUSES,
  PRIORITIES,
  VERIFICATION_STATUSES,
} from "@/constants/buyers";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { BuyerRecord } from "@/types";

interface BuyerFormProps {
  mode: "create" | "edit";
  initialData?: BuyerRecord;
  defaultCountry?: string;
  onSuccess?: (buyer: BuyerRecord) => void;
}

export function BuyerForm({
  mode,
  initialData,
  defaultCountry = "United States",
  onSuccess,
}: BuyerFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    companyName: initialData?.companyName ?? "",
    companyWebsite: initialData?.companyWebsite ?? "",
    industry: initialData?.industry ?? "",
    companySize: initialData?.companySize ?? "",
    businessType: initialData?.businessType ?? "",
    country: initialData?.country ?? defaultCountry,
    state: initialData?.state ?? "",
    city: initialData?.city ?? "",
    companyLinkedin: initialData?.companyLinkedin ?? "",
    contactName: initialData?.contactName ?? "",
    designation: initialData?.designation ?? "",
    department: initialData?.department ?? "",
    businessEmail: initialData?.businessEmail ?? "",
    businessPhone: initialData?.businessPhone ?? "",
    professionalProfile: initialData?.professionalProfile ?? "",
    requirementTitle: initialData?.requirementTitle ?? "",
    requirementDescription: initialData?.requirementDescription ?? "",
    requiredSkills: initialData?.requiredSkills ?? "",
    hiringType: initialData?.hiringType ?? "",
    expectedBudget: initialData?.expectedBudget ?? "",
    currency: initialData?.currency ?? "USD",
    openings:
      initialData?.openings !== null && initialData?.openings !== undefined
        ? String(initialData.openings)
        : "",
    priority: initialData?.priority ?? "Medium",
    dataSource: initialData?.dataSource ?? "Manual Entry",
    sourceUrl: initialData?.sourceUrl ?? "",
    verificationStatus: initialData?.verificationStatus ?? "Pending",
    verificationEvidence: initialData?.verificationEvidence ?? "",
    leadStatus: initialData?.leadStatus ?? "New",
    tags: initialData?.tags ? initialData.tags.join(", ") : "",
    notes: initialData?.notes ?? "",
  });

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const resetForm = () => {
    setForm({
      companyName: "",
      companyWebsite: "",
      industry: "",
      companySize: "",
      businessType: "",
      country: defaultCountry,
      state: "",
      city: "",
      companyLinkedin: "",
      contactName: "",
      designation: "",
      department: "",
      businessEmail: "",
      businessPhone: "",
      professionalProfile: "",
      requirementTitle: "",
      requirementDescription: "",
      requiredSkills: "",
      hiringType: "",
      expectedBudget: "",
      currency: "USD",
      openings: "",
      priority: "Medium",
      dataSource: "Manual Entry",
      sourceUrl: "",
      verificationStatus: "Pending",
      verificationEvidence: "",
      leadStatus: "New",
      tags: "",
      notes: "",
    });
  };

  const submitBuyer = async (addAnother: boolean) => {
    if (!form.companyName.trim()) {
      toast.error("Company Name is required.");
      return;
    }
    if (!form.country.trim()) {
      toast.error("Country is required.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        openings: form.openings.trim() ? Number(form.openings) : null,
      };

      const url =
        mode === "create"
          ? "/api/buyers"
          : `/api/buyers/${initialData?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        toast.error(result.message || "Failed to save buyer.");
        return;
      }

      toast.success(
        mode === "create"
          ? "Buyer added to database."
          : "Buyer details updated."
      );

      if (onSuccess && result.data) {
        onSuccess(result.data);
        return;
      }

      if (addAnother && mode === "create") {
        resetForm();
        router.refresh();
      } else {
        router.push("/buyers");
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving buyer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitBuyer(false);
      }}
      className="space-y-6"
    >
      {/* SECTION A: COMPANY INFORMATION */}
      <Card>
        <CardHeader>
          <CardTitle>Section A: Company Information</CardTitle>
          <CardDescription>
            Core organization profile and geographic market details.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="companyName">
              Company Name <span className="text-[#DC2626]">*</span>
            </Label>
            <Input
              id="companyName"
              required
              value={form.companyName}
              onChange={(e) => updateField("companyName", e.target.value)}
              placeholder="e.g. Horizon Talent Partners"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="companyWebsite">Company Website</Label>
            <Input
              id="companyWebsite"
              value={form.companyWebsite}
              onChange={(e) => updateField("companyWebsite", e.target.value)}
              placeholder="https://company.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Industry</Label>
            <Select
              value={form.industry || "none"}
              onValueChange={(v) => updateField("industry", v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select industry" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unspecified</SelectItem>
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind} value={ind}>
                    {ind}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Company Size</Label>
            <Select
              value={form.companySize || "none"}
              onValueChange={(v) =>
                updateField("companySize", v === "none" ? "" : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select company size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unspecified</SelectItem>
                {COMPANY_SIZES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s} employees
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Business Type</Label>
            <Select
              value={form.businessType || "none"}
              onValueChange={(v) =>
                updateField("businessType", v === "none" ? "" : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select business type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unspecified</SelectItem>
                {BUSINESS_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>
              Country <span className="text-[#DC2626]">*</span>
            </Label>
            <Select
              value={form.country}
              onValueChange={(v) => updateField("country", v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {ALL_COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="state">State / Region</Label>
            <Input
              id="state"
              value={form.state}
              onChange={(e) => updateField("state", e.target.value)}
              placeholder="e.g. California"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
              placeholder="e.g. San Francisco"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="companyLinkedin">Company LinkedIn URL</Label>
            <Input
              id="companyLinkedin"
              value={form.companyLinkedin}
              onChange={(e) => updateField("companyLinkedin", e.target.value)}
              placeholder="https://linkedin.com/company/..."
            />
          </div>
        </CardContent>
      </Card>

      {/* SECTION B: BUSINESS CONTACT INFORMATION */}
      <Card>
        <CardHeader>
          <CardTitle>Section B: Business Contact Information</CardTitle>
          <CardDescription>
            Decision-maker details. Email is optional when only company info is known.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="contactName">Contact Person Name</Label>
            <Input
              id="contactName"
              value={form.contactName}
              onChange={(e) => updateField("contactName", e.target.value)}
              placeholder="e.g. Sarah Jenkins"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="designation">Designation</Label>
            <Input
              id="designation"
              list="designation-suggestions"
              value={form.designation}
              onChange={(e) => updateField("designation", e.target.value)}
              placeholder="e.g. Talent Acquisition Manager"
            />
            <datalist id="designation-suggestions">
              {DESIGNATIONS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="department">Department</Label>
            <Input
              id="department"
              value={form.department}
              onChange={(e) => updateField("department", e.target.value)}
              placeholder="e.g. Human Resources"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessEmail">Business Email</Label>
            <Input
              id="businessEmail"
              type="email"
              value={form.businessEmail}
              onChange={(e) => updateField("businessEmail", e.target.value)}
              placeholder="sarah@company.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessPhone">Business Phone Number</Label>
            <Input
              id="businessPhone"
              value={form.businessPhone}
              onChange={(e) => updateField("businessPhone", e.target.value)}
              placeholder="+1 415 555 0199"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="professionalProfile">Professional Profile URL</Label>
            <Input
              id="professionalProfile"
              value={form.professionalProfile}
              onChange={(e) =>
                updateField("professionalProfile", e.target.value)
              }
              placeholder="https://linkedin.com/in/..."
            />
          </div>
        </CardContent>
      </Card>

      {/* SECTION C: BUSINESS REQUIREMENTS */}
      <Card>
        <CardHeader>
          <CardTitle>Section C: Business Requirements</CardTitle>
          <CardDescription>
            Hiring, staffing, or B2B procurement needs for this buyer.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="requirementTitle">Requirement Title</Label>
            <Input
              id="requirementTitle"
              value={form.requirementTitle}
              onChange={(e) => updateField("requirementTitle", e.target.value)}
              placeholder="e.g. Offshore Full-Stack Engineering Team"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Hiring Type</Label>
            <Select
              value={form.hiringType || "none"}
              onValueChange={(v) =>
                updateField("hiringType", v === "none" ? "" : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select hiring type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unspecified</SelectItem>
                {HIRING_TYPES.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="requiredSkills">Required Skills</Label>
            <Input
              id="requiredSkills"
              value={form.requiredSkills}
              onChange={(e) => updateField("requiredSkills", e.target.value)}
              placeholder="TypeScript, React, Node.js, AWS"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="expectedBudget">Expected Budget</Label>
              <Input
                id="expectedBudget"
                value={form.expectedBudget}
                onChange={(e) => updateField("expectedBudget", e.target.value)}
                placeholder="e.g. 120000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select
                value={form.currency}
                onValueChange={(v) => updateField("currency", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((cur) => (
                    <SelectItem key={cur} value={cur}>
                      {cur}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="openings">Openings</Label>
              <Input
                id="openings"
                type="number"
                min={0}
                value={form.openings}
                onChange={(e) => updateField("openings", e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Priority Level</Label>
              <Select
                value={form.priority}
                onValueChange={(v) => updateField("priority", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5 md:col-span-2 lg:col-span-3">
            <Label htmlFor="requirementDescription">Requirement Description</Label>
            <Textarea
              id="requirementDescription"
              value={form.requirementDescription}
              onChange={(e) =>
                updateField("requirementDescription", e.target.value)
              }
              placeholder="Outline project timeline, contract model, or candidate qualifications..."
            />
          </div>
        </CardContent>
      </Card>

      {/* SECTION D: ADDITIONAL INFORMATION */}
      <Card>
        <CardHeader>
          <CardTitle>Section D: Additional Information</CardTitle>
          <CardDescription>
            Attribution, verification evidence, pipeline status, and notes.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Data Source</Label>
            <Select
              value={form.dataSource}
              onValueChange={(v) => updateField("dataSource", v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATA_SOURCES.map((ds) => (
                  <SelectItem key={ds} value={ds}>
                    {ds}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sourceUrl">Source URL</Label>
            <Input
              id="sourceUrl"
              value={form.sourceUrl}
              onChange={(e) => updateField("sourceUrl", e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="space-y-1.5">
            <Label>Lead Status</Label>
            <Select
              value={form.leadStatus}
              onValueChange={(v) => updateField("leadStatus", v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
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
              value={form.verificationStatus}
              onValueChange={(v) => updateField("verificationStatus", v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VERIFICATION_STATUSES.map((vs) => (
                  <SelectItem key={vs} value={vs}>
                    {vs}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="verificationEvidence">Verification Note / Evidence</Label>
            <Input
              id="verificationEvidence"
              value={form.verificationEvidence}
              onChange={(e) =>
                updateField("verificationEvidence", e.target.value)
              }
              placeholder="e.g. Confirmed via Hunter.io or direct reply"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tags">Tags (comma-separated)</Label>
            <Input
              id="tags"
              value={form.tags}
              onChange={(e) => updateField("tags", e.target.value)}
              placeholder="enterprise, urgent, usa"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2 lg:col-span-3">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Internal notes, call outcomes, or outreach context..."
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={submitting}
        >
          Cancel
        </Button>
        {mode === "create" && (
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => submitBuyer(true)}
          >
            Save and Add Another
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting
            ? "Saving..."
            : mode === "create"
              ? "Save Buyer"
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
