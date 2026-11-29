import "server-only";
import { headers } from "next/headers";
import type { Zone } from "@/lib/permissions";

/** Khu đang mở, do src/proxy.ts gắn vào request theo đường dẫn (/coach/… hoặc /quan-ly/…). */
export async function currentZone(): Promise<Zone> {
  const h = await headers();
  return h.get("x-zone") === "coach" ? "coach" : "quan-ly";
}

/** Đường dẫn gốc của khu đang mở: "/coach" hoặc "/quan-ly". */
export async function zoneBase(): Promise<string> {
  return `/${await currentZone()}`;
}
