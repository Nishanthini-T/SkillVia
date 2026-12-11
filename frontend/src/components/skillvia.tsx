import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Check,
  Cloud,
  Code2,
  Database,
  Gamepad2,
  GraduationCap,
  Palette,
  PenTool,
  Sparkles,
  UserRound,
  UsersRound,
  Video,
} from "lucide-react";

const peerNodes = [
  { label: "Development", icon: Code2, className: "peer-node-dev" },
  { label: "Database", icon: Database, className: "peer-node-database" },
  { label: "AI", icon: BrainCircuit, className: "peer-node-ai" },
  { label: "Designing", icon: PenTool, className: "peer-node-design" },
  { label: "Gaming", icon: Gamepad2, className: "peer-node-gaming" },
  { label: "Creative", icon: Palette, className: "peer-node-creative" },
] as const;

const decorativePeople = ["person-one", "person-two", "person-three", "person-four"] as const;

const skillGroups = [
  {
    title: "Development",
    icon: Code2,
    skills: ["Python", "Java", "JavaScript", "React", "Node", "Express", "Vue", "Vite"],
    className: "skill-group-one",
  },
  {
    title: "Database",
    icon: Database,
    skills: ["MySQL", "Database", "MongoDB"],
    className: "skill-group-two",
  },
  {
    title: "Cloud",
    icon: Cloud,
    skills: ["Cloud", "DevOps"],
    className: "skill-group-three",
  },
  {
    title: "AI & Data",
    icon: BrainCircuit,
    skills: ["Machine Learning", "Data Science", "Data Visualization"],
    className: "skill-group-four",
  },
  {
    title: "App Development",
    icon: GraduationCap,
    skills: ["Flutter", "App Development"],
    className: "skill-group-five",
  },
  {
    title: "Editing",
    icon: Video,
    skills: ["Video Editing *"],
    className: "skill-group-six",
  },
  {
    title: "Gaming",
    icon: Gamepad2,
    skills: ["Game development *"],
    className: "skill-group-seven",
  },
  {
    title: "Creative & Other",
    icon: Palette,
    skills: ["UI/UX", "Chess", "Cooking", "Dance", "Singing", "Painting", "Various Art Work"],
    className: "skill-group-eight",
  },
] as const;

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-3" aria-label="SkillVia home">
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-orbit" />
        <UsersRound size={compact ? 18 : 20} strokeWidth={1.8} />
      </span>
      <span className={compact ? "text-lg font-semibold" : "text-xl font-semibold"}>SkillVia</span>
    </Link>
  );
}

type ActionLinkProps = {
  children: ReactNode;
  variant?: "primary" | "secondary";
  href?: string;
  arrow?: boolean;
};

export function ActionLink({
  children,
  variant = "primary",
  href = "/register",
  arrow = false,
}: ActionLinkProps) {
  return (
    <Link
      to={href as never}
      className={
        variant === "primary" ? "action-link action-primary" : "action-link action-secondary"
      }
    >
      {children}
      {arrow ? <ArrowRight size={17} aria-hidden="true" /> : null}
    </Link>
  );
}

export function Navbar() {
  return (
    <header className="site-header">
      <nav
        className="page-shell grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-5"
        aria-label="Primary navigation"
      >
        <div className="min-w-0">
          <BrandMark />
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <ActionLink variant="secondary" href="/login">
            Login
          </ActionLink>
          <ActionLink href="/register">Register</ActionLink>
        </div>
      </nav>
    </header>
  );
}

function ConnectionLines({ large = false }: { large?: boolean }) {
  if (large) {
    return (
      <svg
        className="network-lines"
        viewBox="0 0 1100 700"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g>
          <line x1="550" y1="350" x2="174" y2="125" />
          <line x1="550" y1="350" x2="502" y2="92" />
          <line x1="550" y1="350" x2="875" y2="130" />
          <line x1="550" y1="350" x2="932" y2="362" />
          <line x1="550" y1="350" x2="854" y2="585" />
          <line x1="550" y1="350" x2="518" y2="614" />
          <line x1="550" y1="350" x2="180" y2="580" />
          <line x1="550" y1="350" x2="125" y2="335" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      className="network-lines"
      viewBox="0 0 650 580"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <g>
        <line x1="325" y1="290" x2="116" y2="105" />
        <line x1="325" y1="290" x2="333" y2="78" />
        <line x1="325" y1="290" x2="540" y2="120" />
        <line x1="325" y1="290" x2="550" y2="340" />
        <line x1="325" y1="290" x2="382" y2="506" />
        <line x1="325" y1="290" x2="106" y2="448" />
        <line x1="116" y1="105" x2="333" y2="78" />
        <line x1="540" y1="120" x2="550" y2="340" />
        <line x1="106" y1="448" x2="382" y2="506" />
      </g>
    </svg>
  );
}

export function PeerNetwork() {
  return (
    <div className="peer-network" aria-label="People connected through skills on SkillVia">
      <div className="network-grid" aria-hidden="true" />
      <ConnectionLines />
      <div className="network-core">
        <span className="core-pulse" />
        <span className="network-core-icon">
          <UsersRound size={26} />
        </span>
        <strong>SkillVia</strong>
        <small>Peer network</small>
      </div>
      {peerNodes.map(({ label, icon: Icon, className }) => (
        <div className={`peer-skill-node ${className}`} key={label}>
          <span>
            <Icon size={16} />
          </span>
          {label}
        </div>
      ))}
      {decorativePeople.map((className) => (
        <div className={`person-node ${className}`} key={className} aria-hidden="true">
          <UserRound size={14} />
        </div>
      ))}
      <div className="network-caption">
        <span /> People <ArrowRight size={13} /> Skills <ArrowRight size={13} /> Connections
      </div>
    </div>
  );
}

import type { ProcessStep } from "@/data/skillvia-data";

export function ProcessCard({ number, title, description, icon: Icon }: ProcessStep) {
  return (
    <article className="process-card">
      <div className="flex items-start justify-between gap-4">
        <span className="process-icon">
          <Icon size={22} />
        </span>
        <span className="process-number">{number}</span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <span className="process-edge" aria-hidden="true" />
    </article>
  );
}

export function SkillNetwork() {
  return (
    <div className="skill-network" aria-label="Skills connected to the peer learning community">
      <ConnectionLines large />
      <div className="skill-network-core">
        <span className="network-core-icon">
          <Sparkles size={25} />
        </span>
        <strong>Peer Learning</strong>
        <span>Community</span>
      </div>
      {skillGroups.map(({ title, icon: Icon, skills, className }) => (
        <article className={`skill-group ${className}`} key={title}>
          <div className="skill-group-title">
            <Icon size={15} />
            <h3>{title}</h3>
          </div>
          <div className="skill-pills">
            {skills.map((skill) => (
              <span className="skill-pill" key={skill}>
                {skill}
              </span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

export function Benefit({ children }: { children: ReactNode }) {
  return (
    <span className="benefit">
      <Check size={14} />
      {children}
    </span>
  );
}
