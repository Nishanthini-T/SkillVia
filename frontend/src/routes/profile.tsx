import { createFileRoute } from "@tanstack/react-router";

import { ProfilePage } from "@/components/profile-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/profile")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Profile | SkillVia" },
      {
        name: "description",
        content: "Manage your SkillVia identity, skills, preferences and professional links.",
      },
    ],
  }),
  component: ProfilePage,
});
