import { createFileRoute } from "@tanstack/react-router";

import { ConnectionsPage } from "@/components/connections-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/connections")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Connections | SkillVia" },
      { name: "description", content: "Manage your learning relationships on SkillVia." },
    ],
  }),
  component: ConnectionsPage,
});
