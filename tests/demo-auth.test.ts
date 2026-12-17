import bcrypt from "bcryptjs";
import { afterEach, describe, expect, it } from "vitest";
import { isDemoModeEnabled } from "../src/lib/db";
import {
  DEMO_USER_DEFAULT_PASSWORD,
  DEMO_USER_EMAIL,
  demoCreateBuyer,
  demoCreateUser,
  demoFindUserByEmail,
  demoQueryBuyers,
  demoUpdateUserPassword,
} from "../src/lib/demo/store";

describe("Local demo mode password authentication & isolation", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("never enables demo mode in production or when DATABASE_URL is configured", () => {
    process.env.LEADBRIDGE_DEMO_MODE = "true";
    process.env.DATABASE_URL = "";
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    expect(isDemoModeEnabled()).toBe(false);

    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/leadbridge";
    expect(isDemoModeEnabled()).toBe(false);

    process.env.DATABASE_URL = "";
    expect(isDemoModeEnabled()).toBe(true);
  });

  it("verifies demo user password with bcryptjs and rejects invalid passwords", async () => {
    const demoUser = demoFindUserByEmail(DEMO_USER_EMAIL);
    expect(demoUser).not.toBeNull();
    expect(demoUser!.passwordHash).not.toBe(DEMO_USER_DEFAULT_PASSWORD);

    const validMatch = await bcrypt.compare(
      DEMO_USER_DEFAULT_PASSWORD,
      demoUser!.passwordHash
    );
    const invalidMatch = await bcrypt.compare(
      "WrongPassword123!",
      demoUser!.passwordHash
    );
    expect(validMatch).toBe(true);
    expect(invalidMatch).toBe(false);
  });

  it("supports registering isolated demo users and updating passwords", async () => {
    const uniqueEmail = `qa-${Date.now()}@example.com`;
    const initialHash = await bcrypt.hash("TestPass1!", 10);
    const createdUser = demoCreateUser({
      name: "QA Tester",
      email: uniqueEmail,
      passwordHash: initialHash,
      companyName: "QA Corp",
    });

    expect(await bcrypt.compare("TestPass1!", createdUser.passwordHash)).toBe(
      true
    );

    // New user starts isolated with 0 buyers (cannot see demo user's 30 buyers)
    const beforeCreate = demoQueryBuyers({ userId: createdUser.id });
    expect(beforeCreate.total).toBe(0);

    demoCreateBuyer(createdUser.id, {
      companyName: "QA Isolated Buyer",
      companyWebsite: "https://qaisolated.example.com",
      normalizedDomain: "qaisolated.example.com",
      industry: "Information Technology",
      companySize: null,
      businessType: null,
      country: "Canada",
      state: null,
      city: null,
      companyLinkedin: null,
      contactName: "Jane QA",
      designation: "CTO",
      department: null,
      businessEmail: "jane@qaisolated.example.com",
      normalizedEmail: "jane@qaisolated.example.com",
      businessPhone: null,
      professionalProfile: null,
      requirementTitle: null,
      requirementDescription: null,
      requiredSkills: null,
      hiringType: null,
      expectedBudget: null,
      currency: "USD",
      openings: null,
      priority: "Medium",
      dataSource: "Manual Entry",
      sourceUrl: null,
      verificationStatus: "Pending",
      verificationEvidence: null,
      leadStatus: "New",
      tags: [],
      notes: null,
    });

    const afterCreate = demoQueryBuyers({ userId: createdUser.id });
    expect(afterCreate.total).toBe(1);

    const updatedHash = await bcrypt.hash("NewTestPass2!", 10);
    expect(demoUpdateUserPassword(createdUser.id, updatedHash)).toBe(true);
    const reloaded = demoFindUserByEmail(uniqueEmail)!;
    expect(await bcrypt.compare("NewTestPass2!", reloaded.passwordHash)).toBe(
      true
    );
    expect(await bcrypt.compare("TestPass1!", reloaded.passwordHash)).toBe(
      false
    );
  });
});
