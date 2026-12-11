import { createFileRoute } from "@tanstack/react-router";

import { FeedbackPage } from "@/components/feedback-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/feedback")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Feedback & Reviews | SkillVia" },
      { name: "description", content: "Share feedback and grow together on SkillVia." },
    ],
  }),
  component: FeedbackPage,
});
