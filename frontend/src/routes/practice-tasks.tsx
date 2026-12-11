import { createFileRoute } from "@tanstack/react-router";

import { PracticeTasksPage } from "@/components/practice-tasks-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/practice-tasks")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Practice Tasks | SkillVia" },
      { name: "description", content: "Learn by doing with peer practice tasks on SkillVia." },
    ],
  }),
  component: PracticeTasksPage,
});
