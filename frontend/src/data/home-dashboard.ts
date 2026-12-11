import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Code2,
  Figma,
  Globe2,
  MessageCircle,
  UsersRound,
} from "lucide-react";
export type DashboardNavItem = { label: string; href: string; icon: LucideIcon };
export const dashboardNavigation: DashboardNavItem[] = [
  { label: "Home", href: "/home", icon: Globe2 },
  { label: "Skill Room", href: "/skill-room", icon: UsersRound },
  { label: "Skill Exchange", href: "/skill-exchange", icon: BookOpen },
  { label: "Chats", href: "/chats", icon: MessageCircle },
  { label: "Feedback", href: "/feedback", icon: CheckCircle2 },
  { label: "Connections", href: "/connections", icon: UsersRound },
  { label: "Practice Tasks", href: "/practice-tasks", icon: Code2 },
  { label: "Requests", href: "/requests", icon: BriefcaseBusiness },
];
