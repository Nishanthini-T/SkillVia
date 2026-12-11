import type { LucideIcon } from "lucide-react";
import { BookOpen, GraduationCap, Sparkles, UserRound, UsersRound } from "lucide-react";

export type ProcessStep = { number: string; title: string; description: string; icon: LucideIcon };

export const processSteps: ProcessStep[] = [
  {
    number: "01",
    title: "Create Your Profile",
    description: "Tell people about yourself and the skills you want to learn or teach.",
    icon: UserRound,
  },
  {
    number: "02",
    title: "Discover Skills & Peers",
    description:
      "Find people with the skills you want to learn or people who want to learn from you.",
    icon: BookOpen,
  },
  {
    number: "03",
    title: "Learn or Teach Together",
    description: "Connect, collaborate and start your learning journey together.",
    icon: UsersRound,
  },
];
