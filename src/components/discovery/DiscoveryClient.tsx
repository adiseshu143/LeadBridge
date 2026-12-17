"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALL_COUNTRIES,
  BUSINESS_TYPES,
  COMPANY_SIZES,
  DATA_SOURCES,
  DESIGNATIONS,
  INDUSTRIES,
  VERIFICATION_STATUSES,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { DiscoveredBuyer, ProviderCapability } from "@/types";

const EXAMPLE_TEMPLATES = [
  {
    label: "IT staffing companies in United States",
    keywords: "IT staffing companies",
    country: "United States",
    industry: "Recruitment and Staffing",
  },
  {
    label: "Recruitment agencies in Canada",
    keywords: "Recruitment agencies",
    country: "Canada",
    industry: "Recruitment and Staffing",
  },
  {
    label: "Software companies hiring developers in Germany",
    keywords: "Software companies hiring developers",
    country: "Germany",
    industry: "Information Technology",
  },
  {
    label: "Healthcare staffing agencies in Australia",
    keywords: "Healthcare staffing agencies",
    country: "Australia",
    industry: "Healthcare",
  },
];

export function DiscoveryClient() {
  const [providers, setProviders] = useState<ProviderCapability[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<"hunter" | "apollo">(
    "hunter"
  );

  // Filters
  const [country, setCountry] = useState("United States");
  const [stateRegion, setStateRegion] = useState("");
  const [city, setCity] = useState("");
  const [industry, setIndustry] = useState("Information Technology");
  const [companyName, setCompanyName] = useState("");
  const [companySize, setCompanySize] = useState("all");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [businessType, setBusinessType] = useState("all");
  const [domain, setDomain] = useState("");
  const [keywords, setKeywords] = useState("");
  const [dataSourceFilter, setDataSourceFilter] = useState("all");
  const [verificationFilter, setVerificationFilter] = useState("all");

  // API search state
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<DiscoveredBuyer[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // Manual research notes quick-save
  const [researchCompany, setResearchCompany] = useState("");
  const [researchWebsite, setResearchWebsite] = useState("");
  const [researchContact, setResearchContact] = useState("");
  const [researchEmail, setResearchEmail] = useState("");
  const [researchNotes, setResearchNotes] = useState("");
  const [savingResearch, setSavingResearch] = useState(false);

  useEffect(() => {
    fetch("/api/discovery/providers")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.providers) {
          setProviders(json.data.providers);
        }
      })
      .catch(() => undefined);
  }, []);

  const currentProvider = providers.find((p) => p.id === selectedProvider);

  const generatedQuery = useMemo(() => {
    const parts = [
      keywords.trim() ||
        (industry !== "all" ? `${industry} companies` : "B2B companies"),
      designation.trim() ? `"${designation.trim()}"` : "",
      companyName.trim(),
      city.trim(),
      stateRegion.trim(),
      country !== "all" ? `in ${country}` : "",
      domain.trim() ? `site:${domain.trim()}` : "",
    ].filter(Boolean);
    return parts.join(" ");
  }, [keywords, industry, designation, companyName, city, stateRegion, country, domain]);

  const handleApiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setResults([]);
    setSelectedIds(new Set());

    try {
      const res = await fetch("/api/discovery/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: selectedProvider,
          domain: domain.trim() || undefined,
          companyName: companyName.trim() || undefined,
          country: country !== "all" ? country : undefined,
          state: stateRegion.trim() || undefined,
          city: city.trim() || undefined,
          industry: industry !== "all" ? industry : undefined,
          companySize: companySize !== "all" ? companySize : undefined,
          designation: designation.trim() || undefined,
          department: department.trim() || undefined,
          keywords: keywords.trim() || undefined,
          page: 1,
          limit: 15,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Provider search failed.");
        return;
      }
      if (json.data?.configured === false) {
        toast.warning(json.data?.warning || "API provider not configured.");
        return;
      }
      const items = (json.data?.items ?? []) as DiscoveredBuyer[];
      setResults(items);
      toast.success(`Retrieved ${items.length} result(s) from ${currentProvider?.name ?? selectedProvider}.`);
    } catch {
      toast.error("Failed to query discovery provider.");
    } finally {
      setSearching(false);
    }
  };

  const mapToBuyerPayload = (item: DiscoveredBuyer) => ({
    companyName: item.companyName,
    companyWebsite: item.companyWebsite,
    industry: item.industry,
    companySize: item.companySize,
    businessType: businessType !== "all" ? businessType : null,
    country: item.country || country || "Other",
    state: item.state,
    city: item.city,
    companyLinkedin: item.companyLinkedin,
    contactName: item.contactName,
    designation: item.designation,
    department: item.department,
    businessEmail: item.businessEmail,
    businessPhone: item.businessPhone,
    professionalProfile: item.professionalProfile,
    dataSource: item.provider,
    sourceUrl: item.sourceUrl,
    verificationStatus: item.verificationStatus,
    verificationEvidence: item.verificationEvidence,
    leadStatus: "New" as const,
    priority: "Medium" as const,
  });

  const handleSaveBuyers = async (itemsToSave: DiscoveredBuyer[]) => {
    if (itemsToSave.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/discovery/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: itemsToSave.map(mapToBuyerPayload),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to save buyers.");
        return;
      }
      toast.success(json.message);
      const savedSet = new Set(itemsToSave.map((i) => i.externalId));
      setResults((prev) =>
        prev.map((r) =>
          savedSet.has(r.externalId) ? { ...r, alreadyExists: true } : r
        )
      );
    } catch {
      toast.error("Unable to save buyers.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportSelectedCsv = () => {
    const selected = results.filter((r) => selectedIds.has(r.externalId));
    if (selected.length === 0) return;
    const headers = [
      "Company Name",
      "Website",
      "Country",
      "Industry",
      "Contact Person",
      "Designation",
      "Business Email",
      "Phone",
      "Source",
    ];
    const escape = (v: string | null) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = selected.map((r) =>
      [
        r.companyName,
        r.companyWebsite,
        r.country,
        r.industry,
        r.contactName,
        r.designation,
        r.businessEmail,
        r.businessPhone,
        r.provider,
      ]
        .map(escape)
        .join(",")
    );
    const csv = `\uFEFF${headers.join(",")}\n${rows.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LeadBridge_Discovery_Selection_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${selected.length} discovered buyer(s).`);
  };

  const handleSaveResearchNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchCompany.trim()) {
      toast.error("Company Name is required to save research notes.");
      return;
    }
    setSavingResearch(true);
    try {
      const res = await fetch("/api/buyers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: researchCompany.trim(),
          companyWebsite: researchWebsite.trim() || null,
          country: country !== "all" ? country : "United States",
          state: stateRegion.trim() || null,
          city: city.trim() || null,
          industry: industry !== "all" ? industry : null,
          contactName: researchContact.trim() || null,
          businessEmail: researchEmail.trim() || null,
          dataSource: "Manual Research",
          verificationStatus: "Pending",
          leadStatus: "New",
          notes: researchNotes.trim() || `Research query: ${generatedQuery}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to save research note.");
        return;
      }
      toast.success("Saved research buyer into your CRM database.");
      setResearchCompany("");
      setResearchWebsite("");
      setResearchContact("");
      setResearchEmail("");
      setResearchNotes("");
    } catch {
      toast.error("Unable to save research note.");
    } finally {
      setSavingResearch(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Discovery Filter Bar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#2563EB]" />
            International Buyer Discovery Filters
          </CardTitle>
          <CardDescription>
            Target international employers, staffing buyers, and decision-makers across regions and industries.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label>Country</Label>
            <Select value={country} onValueChange={setCountry}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Country</SelectItem>
                {ALL_COUNTRIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>State / Region</Label>
            <Input
              value={stateRegion}
              onChange={(e) => setStateRegion(e.target.value)}
              placeholder="e.g. Ontario, Texas"
            />
          </div>

          <div className="space-y-1">
            <Label>City</Label>
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. London, Toronto"
            />
          </div>

          <div className="space-y-1">
            <Label>Industry</Label>
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Industry</SelectItem>
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind} value={ind}>
                    {ind}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Company Name</Label>
            <Input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Stripe"
            />
          </div>

          <div className="space-y-1">
            <Label>Website Domain</Label>
            <Input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. stripe.com"
            />
          </div>

          <div className="space-y-1">
            <Label>Job Designation</Label>
            <Input
              list="discovery-designations"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="e.g. Talent Acquisition Manager"
            />
            <datalist id="discovery-designations">
              {DESIGNATIONS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <Label>Department</Label>
            <Input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. hr, executive, it"
            />
          </div>

          <div className="space-y-1">
            <Label>Company Size</Label>
            <Select value={companySize} onValueChange={setCompanySize}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Size</SelectItem>
                {COMPANY_SIZES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Business Type</Label>
            <Select value={businessType} onValueChange={setBusinessType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Type</SelectItem>
                {BUSINESS_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Data Source</Label>
            <Select
              value={dataSourceFilter}
              onValueChange={setDataSourceFilter}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Source</SelectItem>
                {DATA_SOURCES.map((ds) => (
                  <SelectItem key={ds} value={ds}>
                    {ds}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Verification Status</Label>
            <Select
              value={verificationFilter}
              onValueChange={setVerificationFilter}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Status</SelectItem>
                {VERIFICATION_STATUSES.map((vs) => (
                  <SelectItem key={vs} value={vs}>
                    {vs}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-4">
            <Label>Search Keywords</Label>
            <Input
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. IT staffing companies, software consulting, contract engineering"
            />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="api">
        <TabsList>
          <TabsTrigger value="api">API Discovery</TabsTrigger>
          <TabsTrigger value="manual">Manual Discovery</TabsTrigger>
        </TabsList>

        {/* TAB 1: API DISCOVERY */}
        <TabsContent value="api" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Authorized Data Provider Search</CardTitle>
              <CardDescription>
                Select an authorized provider configured on the server. API keys stay strictly server-side.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {providers.map((prov) => {
                  const active = selectedProvider === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => setSelectedProvider(prov.id)}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? "border-[#2563EB] bg-[#EFF6FF]/60"
                          : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {prov.name}
                        </span>
                        <Badge
                          variant={prov.configured ? "success" : "warning"}
                        >
                          {prov.configured ? "Configured" : "Not Configured"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">
                        {prov.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {currentProvider && !currentProvider.configured && (
                <div className="flex items-start gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                  <div>
                    <p className="font-semibold">
                      API provider not configured ({currentProvider.name})
                    </p>
                    <p className="mt-1">{currentProvider.setupInstructions}</p>
                    <p className="mt-1">
                      Manual discovery, manual buyer entry, Excel/CSV import, and exports remain fully operational.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleApiSearch} className="flex flex-wrap gap-3">
                <Button
                  type="submit"
                  disabled={searching || !currentProvider?.configured}
                >
                  <Search className="h-4 w-4" />
                  {searching
                    ? "Searching Provider..."
                    : `Search with ${currentProvider?.name ?? "Provider"}`}
                </Button>
                <Button asChild variant="outline">
                  <Link href="/settings">Check API Integration Settings</Link>
                </Button>
              </form>
            </CardContent>
          </Card>

          {results.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>
                    Provider Results ({results.length})
                  </CardTitle>
                  <CardDescription>
                    Only fields returned directly by the provider are displayed.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={selectedIds.size === 0}
                    onClick={handleExportSelectedCsv}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Selected ({selectedIds.size})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={selectedIds.size === 0 || saving}
                    onClick={() =>
                      handleSaveBuyers(
                        results.filter((r) => selectedIds.has(r.externalId))
                      )
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save Selected Buyers ({selectedIds.size})
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <Checkbox
                          checked={
                            results.length > 0 &&
                            selectedIds.size === results.length
                          }
                          onCheckedChange={(v) => {
                            if (v) {
                              setSelectedIds(
                                new Set(results.map((r) => r.externalId))
                              );
                            } else {
                              setSelectedIds(new Set());
                            }
                          }}
                        />
                      </TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>Industry</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((item) => (
                      <TableRow key={item.externalId}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(item.externalId)}
                            onCheckedChange={(v) => {
                              setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (v) next.add(item.externalId);
                                else next.delete(item.externalId);
                                return next;
                              });
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-[#0F172A]">
                            {item.companyName}
                          </p>
                          {item.companyWebsite && (
                            <a
                              href={item.companyWebsite}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[#2563EB] hover:underline"
                            >
                              {item.companyWebsite}
                            </a>
                          )}
                        </TableCell>
                        <TableCell>{item.country}</TableCell>
                        <TableCell>{item.industry || "—"}</TableCell>
                        <TableCell>
                          <p className="text-xs font-medium">
                            {item.contactName || "—"}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {item.designation || ""}
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="text-xs">
                              {item.businessEmail || "—"}
                            </p>
                            <Badge
                              variant={
                                item.verificationStatus === "Verified"
                                  ? "success"
                                  : "warning"
                              }
                            >
                              {item.verificationStatus}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.provider}</Badge>
                          {item.lastUpdated && (
                            <p className="mt-1 text-[11px] text-[#64748B]">
                              {item.lastUpdated}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {item.alreadyExists ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              In Database
                            </span>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={saving}
                              onClick={() => handleSaveBuyers([item])}
                            >
                              Add to Database
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: MANUAL DISCOVERY */}
        <TabsContent value="manual" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#2563EB]" />
                  Public Business Search Query Builder
                </CardTitle>
                <CardDescription>
                  Generate compliant search queries from your filters to research public company websites and directories.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-xs font-medium text-[#64748B]">
                    Generated Search Query
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#0F172A]">
                    {generatedQuery}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() =>
                      window.open(
                        `https://www.google.com/search?q=${encodeURIComponent(
                          generatedQuery
                        )}`,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open Google Search
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(generatedQuery);
                      toast.success("Search query copied.");
                    }}
                  >
                    <Copy className="h-4 w-4" />
                    Copy Search Query
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/buyers/new">
                      <Plus className="h-4 w-4" />
                      Add Buyer Manually
                    </Link>
                  </Button>
                </div>

                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Quick International Research Templates
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {EXAMPLE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setKeywords(tpl.keywords);
                          setCountry(tpl.country);
                          setIndustry(tpl.industry);
                        }}
                        className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                      >
                        <span className="font-medium text-[#0F172A]">
                          &ldquo;{tpl.label}&rdquo;
                        </span>
                        <span className="text-[#2563EB]">Use query</span>
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Save Research Notes to Database</CardTitle>
                <CardDescription>
                  Quickly capture a researched company and contact without leaving Discovery.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveResearchNote} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="researchCompany">
                      Company Name <span className="text-[#DC2626]">*</span>
                    </Label>
                    <Input
                      id="researchCompany"
                      required
                      value={researchCompany}
                      onChange={(e) => setResearchCompany(e.target.value)}
                      placeholder="e.g. Apex Staffing Solutions"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="researchWebsite">Company Website</Label>
                      <Input
                        id="researchWebsite"
                        value={researchWebsite}
                        onChange={(e) => setResearchWebsite(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="researchContact">Contact Person</Label>
                      <Input
                        id="researchContact"
                        value={researchContact}
                        onChange={(e) => setResearchContact(e.target.value)}
                        placeholder="Full name"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="researchEmail">Public Business Email</Label>
                    <Input
                      id="researchEmail"
                      type="email"
                      value={researchEmail}
                      onChange={(e) => setResearchEmail(e.target.value)}
                      placeholder="contact@company.com"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="researchNotes">Research Notes</Label>
                    <Textarea
                      id="researchNotes"
                      value={researchNotes}
                      onChange={(e) => setResearchNotes(e.target.value)}
                      placeholder="Hiring signals, open roles, website findings..."
                    />
                  </div>

                  <Button type="submit" disabled={savingResearch}>
                    {savingResearch ? "Saving..." : "Save Research Notes"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
