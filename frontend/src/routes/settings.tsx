import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/components/settings-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/settings")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Settings | SkillVia" },
      { name: "description", content: "Manage your SkillVia account preferences and experience." },
    ],
  }),
  component: SettingsPage,
});
