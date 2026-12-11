import { createFileRoute } from "@tanstack/react-router";

import { SkillRoomPage } from "@/components/skill-room-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/skill-room")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Skill Room | SkillVia" },
      { name: "description", content: "Discover peers, skills and learning partners on SkillVia." },
    ],
  }),
  component: SkillRoomPage,
});
