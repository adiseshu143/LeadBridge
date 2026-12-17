"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileSpreadsheet,
  Globe2,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardStatsPayload {
  stats: {
    totalBuyers: number;
    totalCompanies: number;
    countriesCovered: number;
    verifiedBuyers: number;
    pendingVerification: number;
    addedThisMonth: number;
  };
  recentBuyers: Array<{
    id: string;
    companyName: string;
    contactName: string | null;
    country: string;
    industry: string | null;
    verificationStatus: string;
    leadStatus: string;
    createdAt: string;
  }>;
  recentImports: Array<{
    id: string;
    fileName: string;
    importedRecords: number;
    totalRecords: number;
    status: string;
    createdAt: string;
  }>;
  recentExports: Array<{
    id: string;
    fileName: string;
    format: string;
    recordCount: number;
    createdAt: string;
  }>;
  topCountries: Array<{ country: string; count: number }>;
}

interface DashboardChartsPayload {
  byCountry: Array<{ name: string; value: number }>;
  byIndustry: Array<{ name: string; value: number }>;
  byVerification: Array<{ name: string; value: number }>;
  acquisitionTrend: Array<{ date: string; count: number }>;
}

const CHART_COLORS = [
  "#2563EB",
  "#0EA5E9",
  "#16A34A",
  "#F59E0B",
  "#6366F1",
  "#EC4899",
  "#14B8A6",
  "#64748B",
];

const VERIFICATION_COLORS: Record<string, string> = {
  Verified: "#16A34A",
  Pending: "#F59E0B",
  Invalid: "#DC2626",
};

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 text-center">
      <p className="text-sm font-medium text-[#0F172A]">No data available yet</p>
      <p className="mt-1 text-xs text-[#64748B]">{label}</p>
    </div>
  );
}

export function DashboardClient() {
  const [statsData, setStatsData] = useState<DashboardStatsPayload | null>(null);
  const [chartsData, setChartsData] = useState<DashboardChartsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, chartsRes] = await Promise.all([
          fetch("/api/dashboard/stats"),
          fetch("/api/dashboard/charts"),
        ]);
        const [statsJson, chartsJson] = await Promise.all([
          statsRes.json(),
          chartsRes.json(),
        ]);
        if (!active) return;
        if (!statsRes.ok || !statsJson.success) {
          setError(statsJson.message || "Failed to load dashboard metrics.");
        } else {
          setStatsData(statsJson.data);
        }
        if (chartsRes.ok && chartsJson.success) {
          setChartsData(chartsJson.data);
        }
      } catch {
        if (active) setError("Unable to load dashboard analytics.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-80 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !statsData) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-sm font-medium text-[#DC2626]">
            {error || "Unable to load dashboard."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const { stats, recentBuyers, recentImports, recentExports, topCountries } =
    statsData;

  const kpis = [
    {
      label: "Total Buyers",
      value: stats.totalBuyers,
      icon: Users,
      tone: "text-[#2563EB] bg-[#EFF6FF]",
    },
    {
      label: "Total Companies",
      value: stats.totalCompanies,
      icon: Building2,
      tone: "text-[#0F172A] bg-[#F1F5F9]",
    },
    {
      label: "Countries Covered",
      value: stats.countriesCovered,
      icon: Globe2,
      tone: "text-[#0284C7] bg-[#F0F9FF]",
    },
    {
      label: "Verified Buyers",
      value: stats.verifiedBuyers,
      icon: CheckCircle2,
      tone: "text-[#16A34A] bg-[#F0FDF4]",
    },
    {
      label: "Pending Verification",
      value: stats.pendingVerification,
      icon: Clock,
      tone: "text-[#D97706] bg-[#FFFBEB]",
    },
    {
      label: "Added This Month",
      value: stats.addedThisMonth,
      icon: CalendarPlus,
      tone: "text-[#2563EB] bg-[#EFF6FF]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">Quick Actions</h2>
          <p className="text-xs text-[#64748B]">
            Collect, import, verify, and export international buyer intelligence.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/discovery">
              <Compass className="h-4 w-4 text-[#2563EB]" />
              Discover Buyers
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/buyers/new">
              <UserPlus className="h-4 w-4 text-[#2563EB]" />
              Add Buyer
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/import">
              <Upload className="h-4 w-4 text-[#2563EB]" />
              Import Excel
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/export">
              <Download className="h-4 w-4" />
              Export Buyers
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">
                    {kpi.label}
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-[#0F172A]">
                  {kpi.value.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Buyers by Country - Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Buyers by Country</CardTitle>
            <CardDescription>Top countries in your buyer database</CardDescription>
          </CardHeader>
          <CardContent>
            {chartsData && chartsData.byCountry.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartsData.byCountry}
                    margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Bar dataKey="value" name="Buyers" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyChart label="Add or import buyers to view country distribution." />
            )}
          </CardContent>
        </Card>

        {/* Buyers by Industry - Donut Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Buyers by Industry</CardTitle>
            <CardDescription>Sector breakdown across stored accounts</CardDescription>
          </CardHeader>
          <CardContent>
            {chartsData && chartsData.byIndustry.length > 0 ? (
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartsData.byIndustry}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {chartsData.byIndustry.map((_, index) => (
                          <Cell
                            key={index}
                            fill={CHART_COLORS[index % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {chartsData.byIndustry.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                        <span className="truncate text-[#0F172A]">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-semibold text-[#64748B]">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyChart label="Industry distribution appears once buyers are saved." />
            )}
          </CardContent>
        </Card>

        {/* Buyer Acquisition Trend - Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Buyer Acquisition Trend</CardTitle>
            <CardDescription>Monthly buyers added to your workspace</CardDescription>
          </CardHeader>
          <CardContent>
            {chartsData && chartsData.acquisitionTrend.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartsData.acquisitionTrend}
                    margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "#64748B" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="count"
                      name="Buyers Added"
                      stroke="#2563EB"
                      strokeWidth={2}
                      dot={{ r: 3, fill: "#2563EB" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyChart label="Monthly acquisition trends will appear as records are added." />
            )}
          </CardContent>
        </Card>

        {/* Verification Status - Donut Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Verification Status</CardTitle>
            <CardDescription>
              Contact verification coverage across your buyer records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartsData && chartsData.byVerification.length > 0 ? (
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartsData.byVerification}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {chartsData.byVerification.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={
                              VERIFICATION_COLORS[entry.name] ??
                              CHART_COLORS[idx % CHART_COLORS.length]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2.5">
                  {chartsData.byVerification.map((entry) => (
                    <div
                      key={entry.name}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor:
                              VERIFICATION_COLORS[entry.name] ?? "#64748B",
                          }}
                        />
                        <span className="font-medium text-[#0F172A]">
                          {entry.name}
                        </span>
                      </div>
                      <span className="font-semibold text-[#0F172A]">
                        {entry.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyChart label="Verification breakdown appears when buyer records exist." />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Summary Grids */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recently Added Buyers */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recently Added Buyers</CardTitle>
              <CardDescription>Latest organizations added to your CRM</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/buyers">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentBuyers.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
                <p className="text-sm font-medium text-[#0F172A]">
                  No buyers added yet
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Start by adding a buyer manually, importing a spreadsheet, or searching via discovery.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {recentBuyers.map((buyer) => (
                  <div
                    key={buyer.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/buyers/${buyer.id}`}
                        className="block truncate text-sm font-medium text-[#0F172A] hover:text-[#2563EB]"
                      >
                        {buyer.companyName}
                      </Link>
                      <p className="truncate text-xs text-[#64748B]">
                        {[buyer.contactName, buyer.industry, buyer.country]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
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
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Countries */}
        <Card>
          <CardHeader>
            <CardTitle>Top Countries</CardTitle>
            <CardDescription>Highest buyer concentration by market</CardDescription>
          </CardHeader>
          <CardContent>
            {topCountries.length === 0 ? (
              <p className="text-xs text-[#64748B]">No country metrics yet.</p>
            ) : (
              <div className="space-y-3">
                {topCountries.map((row) => (
                  <div key={row.country} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">
                        {row.country}
                      </span>
                      <span className="text-[#64748B]">{row.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-full bg-[#2563EB]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (row.count / Math.max(1, stats.totalBuyers)) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Import & Export Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Import Activity</CardTitle>
              <CardDescription>Latest Excel and CSV uploads</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/import">Import Data</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentImports.length === 0 ? (
              <p className="text-xs text-[#64748B]">No imports recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {recentImports.map((imp) => (
                  <div
                    key={imp.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#2563EB]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#0F172A]">
                          {imp.fileName}
                        </p>
                        <p className="text-[#64748B]">
                          {imp.importedRecords} of {imp.totalRecords} imported
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        imp.status === "completed"
                          ? "success"
                          : imp.status === "partial"
                            ? "warning"
                            : "destructive"
                      }
                    >
                      {imp.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Export Activity</CardTitle>
              <CardDescription>Latest generated spreadsheets & files</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/export">Export Data</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentExports.length === 0 ? (
              <p className="text-xs text-[#64748B]">No exports recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {recentExports.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#0F172A]">
                        {exp.fileName}
                      </p>
                      <p className="text-[#64748B]">
                        {exp.recordCount} record(s) •{" "}
                        {new Date(exp.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline" className="uppercase">
                      {exp.format}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
