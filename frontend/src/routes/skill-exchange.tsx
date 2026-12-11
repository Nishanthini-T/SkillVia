import { createFileRoute } from "@tanstack/react-router";

import { SkillExchangePage } from "@/components/skill-exchange-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/skill-exchange")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Skill Exchange | SkillVia" },
      {
        name: "description",
        content: "Schedule, manage and track peer learning exchanges on SkillVia.",
      },
    ],
  }),
  component: SkillExchangePage,
});
