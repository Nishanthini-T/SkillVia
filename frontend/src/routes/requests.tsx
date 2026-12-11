import { createFileRoute } from "@tanstack/react-router";

import { RequestsPage } from "@/components/requests-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/requests")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Connection Requests | SkillVia" },
      { name: "description", content: "Manage your SkillVia connection requests." },
    ],
  }),
  component: RequestsPage,
});
