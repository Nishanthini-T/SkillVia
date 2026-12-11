import { createFileRoute } from "@tanstack/react-router";

import { ChatsPage } from "@/components/chats-page";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/chats")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Chats | SkillVia" },
      {
        name: "description",
        content: "Connect, communicate and learn together on SkillVia.",
      },
    ],
  }),
  component: ChatsPage,
});
