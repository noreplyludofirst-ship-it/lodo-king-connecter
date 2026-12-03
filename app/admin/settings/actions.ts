"use server";
import { refresh } from "next/cache";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/server/auth";
import { can } from "@/lib/auth/roles";
import { prisma } from "@/lib/server/prisma";

export type DemoBaseUrlState = { error?: string; ok?: boolean };

export async function saveDemoBaseUrl(rawName: string, rawUrl: string): Promise<DemoBaseUrlState> {
  const admin = await getCurrentUser();
  if (!admin || !can(admin, "admin.settings.manage")) return { error: "You are not allowed to change platform settings" };
  const name = String(rawName ?? "").trim().slice(0, 100);
  const value = String(rawUrl ?? "").trim().replace(/\/+$/, "").slice(0, 300);
  await prisma.$transaction(async (tx) => {
    await tx.platformSetting.upsert({
      where: { key: "demo_payment_payee_name" },
      create: { key: "demo_payment_payee_name", value: name, description: "Payee name displayed on the demo-wallet payment page.", isPublic: false, updatedById: admin.id },
      update: { value: name, description: "Payee name displayed on the demo-wallet payment page.", isPublic: false, updatedById: admin.id },
    });
    await tx.platformSetting.upsert({
      where: { key: "demo_payment_base_url" },
      create: { key: "demo_payment_base_url", value, description: "Site origin used by the demo-wallet QR and link.", isPublic: false, updatedById: admin.id },
      update: { value, description: "Site origin used by the demo-wallet QR and link.", isPublic: false, updatedById: admin.id },
    });
    await tx.adminAction.create({ data: { adminId: admin.id, action: "demo_payment_settings_changed", targetType: "platform_setting", targetId: "demo_payment_base_url", reason: null, details: { payeeName: name || "Default", baseUrl: value || "APP_URL fallback" } as Prisma.InputJsonValue } });
  });
  refresh();
  return { ok: true };
}
