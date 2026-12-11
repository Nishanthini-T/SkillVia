import { createFileRoute } from "@tanstack/react-router";

import { RegisterPage } from "@/components/register-page";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create Your Account — SkillVia" },
      {
        name: "description",
        content:
          "Join SkillVia to learn new skills, share what you know, and grow with a peer-powered community.",
      },
      { property: "og:title", content: "Create Your SkillVia Account" },
      {
        property: "og:description",
        content: "Join a community where people learn, teach and grow together.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});
