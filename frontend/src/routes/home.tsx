import { createFileRoute } from "@tanstack/react-router";

import { HomeDashboard } from "@/components/home-dashboard";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/home")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Home | SkillVia" },
      {
        name: "description",
        content: "Your SkillVia workspace for learning, teaching and connecting with peers.",
      },
    ],
  }),
  component: HomeDashboard,
});
