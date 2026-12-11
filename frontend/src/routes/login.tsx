import { createFileRoute } from "@tanstack/react-router";

import { LoginPage } from "@/components/login-page";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Welcome Back — SkillVia" },
      {
        name: "description",
        content: "Log in to continue learning, teaching and growing with the SkillVia community.",
      },
      { property: "og:title", content: "Welcome Back — SkillVia" },
      {
        property: "og:description",
        content: "Continue your journey with the SkillVia peer learning community.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});
