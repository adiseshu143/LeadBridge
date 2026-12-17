"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, Globe, Info, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dbReady, setDbReady] = useState<boolean | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [demoEmail, setDemoEmail] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((json) => {
        if (json?.data) {
          setDbReady(
            Boolean(json.data.databaseConfigured && json.data.databaseConnected)
          );
          setDemoMode(Boolean(json.data.demoMode));
          setDemoEmail(json.data.demoEmail ?? null);
        }
      })
      .catch(() => setDbReady(null));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password. Please verify your credentials.");
        return;
      }

      toast.success("Signed in to LeadBridge");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
          <Globe className="h-5 w-5" />
        </div>
        <div>
          <span className="block text-lg font-bold tracking-tight text-[#0F172A]">
            LeadBridge
          </span>
          <span className="block text-xs text-[#64748B]">
            International Buyer Discovery & Export Platform
          </span>
        </div>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-xl">Sign in to your account</CardTitle>
          <CardDescription>
            Access your buyer database, imports, saved lists, and exports.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {demoMode && (
            <div className="mb-4 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs text-[#1E3A8A] space-y-2">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div>
                  <p className="font-semibold">
                    Demo Mode Active
                  </p>
                  <p className="mt-0.5">
                    Sign in with password authentication using the demo
                    workspace (30 fictional <code>example.com</code> buyers):
                  </p>
                  <p className="mt-1 font-mono text-[11px]">
                    Email: {demoEmail || "demo@leadbridge.example.com"}
                    <br />
                    Password: LeadBridgeDemo1!
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full bg-white"
                onClick={() => {
                  setEmail(demoEmail || "demo@leadbridge.example.com");
                  setPassword("LeadBridgeDemo1!");
                }}
              >
                Fill Demo Credentials
              </Button>
            </div>
          )}

          {dbReady === false && !demoMode && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
              <div className="space-y-1">
                <p className="font-semibold">Database or Demo Mode setup required</p>
                <p>
                  Set <code>DATABASE_URL</code> and <code>AUTH_SECRET</code> in your
                  environment variables (or Vercel Project Settings) and run{" "}
                  <code>npm run db:push</code>.
                </p>
                <p>
                  To preview with fictional demo data without a database, explicitly set{" "}
                  <code>LEADBRIDGE_DEMO_MODE=true</code> and <code>AUTH_SECRET</code> in
                  your environment variables and redeploy.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Work Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="pl-9"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            Need an account?{" "}
            <Link
              href="/register"
              className="font-medium text-[#2563EB] hover:underline"
            >
              Create a LeadBridge workspace
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
