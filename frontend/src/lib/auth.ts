import { redirect } from "@tanstack/react-router";
import { getAccessToken } from "@/lib/api";

export function requireAuth() {
  if (typeof window === "undefined") return;
  if (!getAccessToken()) throw redirect({ to: "/login" });
}
