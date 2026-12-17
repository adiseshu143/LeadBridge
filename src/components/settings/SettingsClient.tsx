"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  ALL_COUNTRIES,
  EXPORT_FORMATS,
  PAGINATION_SIZES,
} from "@/constants/buyers";
import { Badge } from "@/components/ui/badge";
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
import type { ExportFormat, ProviderCapability } from "@/types";

export function SettingsClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [defaultExportFormat, setDefaultExportFormat] =
    useState<ExportFormat>("xlsx");
  const [defaultCountry, setDefaultCountry] = useState("United States");
  const [defaultPaginationSize, setDefaultPaginationSize] = useState(25);
  const [providers, setProviders] = useState<ProviderCapability[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          const p = json.data.profile;
          setName(p.name ?? "");
          setEmail(p.email ?? "");
          setCompanyName(p.companyName ?? "");
          setDefaultExportFormat(p.defaultExportFormat ?? "xlsx");
          setDefaultCountry(p.defaultCountry ?? "United States");
          setDefaultPaginationSize(p.defaultPaginationSize ?? 25);
          setProviders(json.data.providers ?? []);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim() || null,
          defaultExportFormat,
          defaultCountry,
          defaultPaginationSize,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to update settings.");
        return;
      }
      toast.success("Profile and workspace defaults saved.");
    } catch {
      toast.error("Unable to save settings.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Password change failed.");
        return;
      }
      toast.success("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    } catch {
      toast.error("Unable to change password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* User Profile & Workspace Defaults */}
      <Card>
        <CardHeader>
          <CardTitle>User Profile & Workspace Defaults</CardTitle>
          <CardDescription>
            Manage your account information and default buyer export/table preferences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settingsName">Full Name</Label>
                <Input
                  id="settingsName"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settingsEmail">Email Address</Label>
                <Input id="settingsEmail" value={email} disabled />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settingsCompany">Agency / Company Name</Label>
                <Input
                  id="settingsCompany"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Default Country</Label>
                <Select
                  value={defaultCountry}
                  onValueChange={setDefaultCountry}
                >
                  <SelectTrigger>
                    <SelectValue />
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
                <Label>Default Export Format</Label>
                <Select
                  value={defaultExportFormat}
                  onValueChange={(v) =>
                    setDefaultExportFormat(v as ExportFormat)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPORT_FORMATS.map((fmt) => (
                      <SelectItem key={fmt} value={fmt}>
                        {fmt.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Default Pagination Size</Label>
                <Select
                  value={String(defaultPaginationSize)}
                  onValueChange={(v) => setDefaultPaginationSize(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGINATION_SIZES.map((s) => (
                      <SelectItem key={s} value={String(s)}>
                        {s} rows per page
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            Change Password
          </CardTitle>
          <CardDescription>
            Passwords are hashed with bcryptjs and verified server-side.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters with letters and numbers"
              />
            </div>

            <Button type="submit" variant="outline" disabled={savingPassword}>
              {savingPassword ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* API Integration Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            API Integration Status
          </CardTitle>
          <CardDescription>
            Provider API keys are read strictly from server environment variables and are never exposed to the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {providers.map((prov) => (
            <div
              key={prov.id}
              className="rounded-xl border border-[#E2E8F0] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {prov.name}
                  </p>
                  <p className="text-xs text-[#64748B]">{prov.description}</p>
                </div>
                <Badge variant={prov.configured ? "success" : "warning"}>
                  {prov.configured ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Configured
                    </span>
                  ) : (
                    "Not Configured"
                  )}
                </Badge>
              </div>
              {!prov.configured && (
                <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
                  <span className="font-semibold">Setup: </span>
                  {prov.setupInstructions}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
