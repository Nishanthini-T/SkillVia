import { Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Command,
  Menu,
  MessageCircle,
  Search,
  Settings,
  Sparkles,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/api";
import { connectionQueryKeys } from "@/lib/connection-api";
import { getPracticeTasks } from "@/lib/practice-task-api";
import { getExchangeSessionsPage } from "@/lib/skill-exchange-api";
import { useCurrentProfileQuery, type UserSkillDto } from "@/lib/profile-api";
import { dashboardNavigation } from "@/data/home-dashboard";
import {
  getSkillRoomRecommendations,
  sendSkillRoomConnectionRequest,
  skillRoomRecommendationsKey,
  toRoomStudent,
} from "@/lib/skill-room-api";
import type { RoomStudent } from "@/data/skill-room-data";

const tones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;
type Tone = keyof typeof tones;
type ActivityEvent = {
  activityId: number;
  eventType: string;
  description: string;
  createdAt: string;
};
type ActivityPage = { content: ActivityEvent[] };

function Avatar({
  initials,
  tone = "cyan",
  imageUrl,
  small = false,
}: {
  initials: string;
  tone?: Tone;
  imageUrl?: string | null;
  small?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${tones[tone]} ${small ? "h-8 w-8 text-[10px]" : "h-11 w-11 text-xs"}`}
    >
      {initials}
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
    </span>
  );
}

function Brand() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 font-display text-lg font-semibold text-foreground"
    >
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-orbit" />
        <UsersRound size={19} strokeWidth={1.8} />
      </span>
      <span>SkillVia</span>
    </Link>
  );
}

export function Sidebar({
  open,
  onClose,
  activeLabel = "Home",
}: {
  open: boolean;
  onClose: () => void;
  activeLabel?: string;
}) {
  const navigate = useNavigate();
  const { logout, user, isRestoring } = useAuth();
  const profile = useCurrentProfileQuery(Boolean(user) && !isRestoring);
  const initials =
    user?.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() ?? "";
  return (
    <>
      <button
        className={`fixed inset-0 z-30 bg-background/70 backdrop-blur-sm transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        aria-label="Close navigation"
        onClick={onClose}
      />
      <aside
        className={`dashboard-sidebar fixed inset-y-0 left-0 z-40 flex w-[268px] -translate-x-full flex-col border-r border-border/70 bg-background/95 px-4 py-5 backdrop-blur-2xl transition-transform duration-300 lg:translate-x-0 ${open ? "translate-x-0" : ""}`}
        aria-label="SkillVia navigation"
      >
        <div className="flex items-center justify-between px-2">
          <Brand />
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-cyan lg:hidden"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={19} />
          </Button>
        </div>
        <nav className="mt-10 grid gap-1" aria-label="Dashboard navigation">
          <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[.16em] text-muted-foreground/65">
            Workspace
          </p>
          {dashboardNavigation.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              to={href as never}
              onClick={onClose}
              className={`group flex min-h-11 items-center gap-3 rounded-lg px-3 text-[12px] font-bold transition-colors ${label === activeLabel ? "bg-cyan/10 text-cyan" : "text-muted-foreground hover:bg-cyan/7 hover:text-foreground"}`}
            >
              <Icon size={17} />
              <span>{label}</span>
              {label === activeLabel ? (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan" />
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid gap-1 border-t border-border/70 pt-4">
          <Link
            to="/settings"
            onClick={onClose}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[12px] font-bold text-muted-foreground"
          >
            <Settings size={17} /> Settings
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              onClose();
              navigate({ to: "/" });
            }}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[12px] font-bold text-muted-foreground hover:text-magenta"
          >
            <ArrowRight size={17} className="rotate-180" /> Logout
          </button>
          <Link
            to="/profile"
            onClick={onClose}
            className="mt-3 flex items-center gap-3 rounded-xl border border-border/70 bg-surface/55 p-3"
          >
            <Avatar
              initials={initials}
              small
              tone="magenta"
              imageUrl={profile.data?.profileImageUrl ?? null}
            />
            <div className="min-w-0">
              <strong className="block truncate text-xs">
                {isRestoring ? "Loading profile..." : (user?.fullName ?? "Profile")}
              </strong>
              <span className="mt-0.5 block text-[10px] text-muted-foreground">
                {user ? `ID: ${user.userId}` : ""}
              </span>
            </div>
            <ChevronRight className="ml-auto text-muted-foreground" size={15} />
          </Link>
        </div>
      </aside>
    </>
  );
}

function Heading({
  kicker,
  title,
  action,
}: {
  kicker: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <span className="eyebrow">
          <span /> {kicker}
        </span>
        <h2 className="mt-2 font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

function OverviewCard({
  kind,
  skills,
  loading,
  error,
}: {
  kind: "learning" | "teaching";
  skills: UserSkillDto[];
  loading: boolean;
  error: boolean;
}) {
  const learning = kind === "learning";
  return (
    <article
      className={`group relative overflow-hidden rounded-xl border p-5 shadow-[0_16px_42px_color-mix(in_oklab,var(--background)_36%,transparent)] sm:p-6 ${learning ? "border-cyan/25 bg-cyan/[.045]" : "border-magenta/25 bg-magenta/[.045]"}`}
    >
      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span
              className={`text-[10px] font-extrabold uppercase tracking-[.14em] ${learning ? "text-cyan" : "text-magenta"}`}
            >
              {learning ? "Learning journey" : "Teaching space"}
            </span>
            <h3 className="mt-2 font-display text-xl font-semibold">
              {learning ? "Skills I am learning" : "Skills I am teaching"}
            </h3>
          </div>
          <span
            className={`grid h-10 w-10 place-items-center rounded-lg ${learning ? "bg-cyan/10 text-cyan" : "bg-magenta/10 text-magenta"}`}
          >
            {learning ? <BookOpen size={19} /> : <Sparkles size={19} />}
          </span>
        </div>
        {loading ? (
          <p className="mt-6 text-xs text-muted-foreground">Loading skills…</p>
        ) : error ? (
          <p className="mt-6 text-xs text-destructive">
            Could not load skills. Please try again later.
          </p>
        ) : skills.length ? (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill.userSkillId}
                  className="rounded-full border border-border/80 bg-background/30 px-2.5 py-1 text-[10px] font-bold text-muted-foreground"
                >
                  {skill.skillName}
                </span>
              ))}
            </div>
            <div className="mt-6 border-t border-border/70 pt-4">
              <strong className="block font-display text-2xl">{skills.length}</strong>
              <span className="text-[10px] text-muted-foreground">
                {learning ? "skills I am learning" : "skills I am teaching"}
              </span>
            </div>
          </>
        ) : (
          <p className="mt-6 rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
            No {learning ? "learning" : "teaching"} skills added yet.
          </p>
        )}
        <Link
          to="/profile"
          className={`mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold ${learning ? "text-cyan" : "text-magenta"}`}
        >
          Manage skills <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}

function PeerCard({
  peer,
  onConnect,
  pending,
}: {
  peer: RoomStudent;
  onConnect: (id: number) => void;
  pending: boolean;
}) {
  return (
    <article className="group flex min-h-[250px] flex-col rounded-xl border border-border bg-surface/65 p-5 transition-all hover:border-cyan/35">
      <div className="flex items-start gap-3">
        <Avatar initials={peer.initials} tone={peer.tone} imageUrl={peer.profileImageUrl} />
        <div className="min-w-0">
          <h3 className="text-sm font-bold">{peer.name}</h3>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{peer.userCode}</p>
          {peer.college ? (
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{peer.college}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-5 grid gap-3 text-[10px]">
        {peer.teaches.length ? (
          <div>
            <span className="text-muted-foreground">Can teach</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {peer.teaches.map((skill) => (
                <span key={skill} className="rounded-md bg-cyan/8 px-2 py-1 font-bold text-cyan">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        {peer.learns.length ? (
          <div>
            <span className="text-muted-foreground">Wants to learn</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {peer.learns.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-violet/10 px-2 py-1 font-bold text-[#c7baff]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      {peer.bio ? (
        <p className="mt-auto pt-5 text-[10px] text-muted-foreground">{peer.bio}</p>
      ) : null}
      <Button
        className="mt-4 h-9 w-full rounded-md text-xs"
        disabled={pending}
        onClick={() => onConnect(peer.id)}
      >
        {pending ? "Sending…" : "Connect"}
      </Button>
    </article>
  );
}

function relativeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const delta = date.getTime() - Date.now();
  const minutes = Math.round(delta / 60000);
  if (Math.abs(minutes) < 60)
    return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24)
    return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(hours, "hour");
  return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(
    Math.round(hours / 24),
    "day",
  );
}

export function HomeDashboard() {
  const { user, isRestoring } = useAuth();
  const enabled = Boolean(user) && !isRestoring;
  const profile = useCurrentProfileQuery(enabled);
  const client = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const skillsQuery = useQuery({
    queryKey: ["user-skills", "me"],
    queryFn: ({ signal }) => apiRequest<UserSkillDto[]>("/user-skills/me", { signal }),
    enabled,
  });
  const dashboardStatisticsQuery = useQuery({
    queryKey: ["dashboard-statistics"],
    queryFn: ({ signal }) =>
      apiRequest<{
        totalConnections: number;
        upcomingSessions: number;
        pendingPracticeTasks: number;
      }>("/dashboard/statistics", { signal }),
    enabled,
  });
  const sessionsQuery = useQuery({
    queryKey: ["exchange-sessions", "me", "upcoming"],
    queryFn: ({ signal }) => getExchangeSessionsPage("upcoming", { page: 0, size: 1 }, signal),
    enabled,
  });
  const tasksQuery = useQuery({
    queryKey: ["practice-tasks", "me", "assigned"],
    queryFn: ({ signal }) => getPracticeTasks("assigned", { page: 0, size: 1 }, signal),
    enabled,
  });
  const activityQuery = useQuery({
    queryKey: ["activity-events", "me"],
    queryFn: ({ signal }) =>
      apiRequest<ActivityPage>("/activity-events/me?page=0&size=5", { signal }),
    enabled,
  });
  const recommendationsQuery = useQuery({
    queryKey: skillRoomRecommendationsKey,
    queryFn: ({ signal }) => getSkillRoomRecommendations(signal),
    enabled,
  });
  const requestMutation = useMutation({
    mutationFn: (id: number) => sendSkillRoomConnectionRequest(id),
    onSuccess: async () => {
      setActionMessage("Connection request sent.");
      await Promise.all([
        client.invalidateQueries({ queryKey: skillRoomRecommendationsKey }),
        client.invalidateQueries({ queryKey: connectionQueryKeys.sent }),
        client.invalidateQueries({ queryKey: connectionQueryKeys.received }),
      ]);
    },
    onError: () => setActionMessage("Could not send the request. Please try again."),
  });
  const firstName = user?.fullName.trim().split(/\s+/)[0] ?? "";
  const initials =
    user?.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() ?? "";
  const learningSkills = (skillsQuery.data ?? []).filter((skill) => skill.skillType === "LEARN");
  const teachingSkills = (skillsQuery.data ?? []).filter((skill) => skill.skillType === "TEACH");
  const students = useMemo(
    () => (recommendationsQuery.data ?? []).map(toRoomStudent),
    [recommendationsQuery.data],
  );
  const filteredPeers = useMemo(
    () =>
      students.filter((peer) =>
        `${peer.name} ${peer.userCode} ${peer.teaches.join(" ")} ${peer.learns.join(" ")}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [students, query],
  );
  const pendingTasks = tasksQuery.data?.content ?? [];
  const upcomingSessions = sessionsQuery.data?.content ?? [];
  const activities = activityQuery.data?.content ?? [];

  return (
    <main id="home" className="dashboard-page min-h-screen bg-background text-foreground">
      <div className="dashboard-ambient" aria-hidden="true">
        <span />
        <span />
        <i />
        <i />
      </div>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="relative min-h-screen lg:pl-[268px]">
        <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-5 sm:px-8 xl:px-10">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-cyan lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </Button>
            <div className="min-w-0">
              <span className="hidden text-[10px] font-extrabold uppercase tracking-[.16em] text-cyan sm:block">
                Your workspace
              </span>
              <h1 className="font-display text-xl font-semibold">Home</h1>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-4">
              <label className="hidden h-10 w-[min(34vw,300px)] items-center gap-2 rounded-lg border border-border bg-surface/55 px-3 text-muted-foreground focus-within:border-cyan/50 md:flex">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                  placeholder="Search skills, students..."
                />
                <kbd className="hidden rounded border border-border px-1.5 py-0.5 text-[9px] text-muted-foreground lg:block">
                  <Command size={10} />
                </kbd>
              </label>
              <Link
                to="/skill-room"
                aria-label="Explore Skill Room"
                className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:text-cyan"
              >
                <CircleHelp size={18} />
              </Link>
              <div className="relative">
                <button
                  className="flex items-center gap-2 rounded-full border border-border/80 bg-surface/55 p-1 pr-2"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-expanded={menuOpen}
                >
                  <Avatar
                    initials={initials}
                    small
                    tone="magenta"
                    imageUrl={profile.data?.profileImageUrl ?? null}
                  />
                  <span className="hidden text-xs font-bold sm:block">
                    {isRestoring ? "" : firstName}
                  </span>
                  <ChevronDown size={14} className="text-muted-foreground" />
                </button>
                {menuOpen ? (
                  <div className="absolute right-0 top-12 w-44 rounded-lg border border-border bg-surface-strong p-1.5 shadow-2xl">
                    <Link
                      to="/profile"
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-bold text-muted-foreground"
                    >
                      <UserRound size={15} /> My profile
                    </Link>
                    <Link
                      to="/settings"
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-bold text-muted-foreground"
                    >
                      <Settings size={15} /> Settings
                    </Link>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 sm:pt-10 xl:px-10">
          <section className="dashboard-welcome relative overflow-hidden rounded-2xl border border-cyan/20 bg-gradient-to-br from-violet/20 via-surface/70 to-magenta/10 p-6 shadow-[0_20px_60px_color-mix(in_oklab,var(--background)_40%,transparent)] sm:p-8 lg:p-10">
            <div className="relative z-10 max-w-2xl">
              <span className="eyebrow">
                <span />{" "}
                {new Intl.DateTimeFormat(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                }).format(new Date())}
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                {isRestoring
                  ? "Loading your workspace..."
                  : firstName
                    ? `Welcome back, ${firstName}!`
                    : "Welcome to SkillVia!"}
              </h2>
              {profile.isLoading ? (
                <p className="mt-4 text-sm text-muted-foreground">Loading your profile…</p>
              ) : profile.isError ? (
                <p className="mt-4 text-sm text-destructive">
                  Profile details could not be loaded.
                </p>
              ) : (
                <p className="mt-4 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">
                  {[
                    profile.data?.college,
                    profile.data?.department,
                    profile.data?.year,
                    profile.data?.location,
                  ]
                    .filter(Boolean)
                    .join(" · ") ||
                    profile.data?.bio ||
                    "Complete your profile to share more about your learning goals."}
                </p>
              )}
              <Link to="/skill-room" className="action-link action-primary mt-7">
                Explore Skills <ArrowRight size={17} />
              </Link>
            </div>
            <div className="dashboard-welcome-art" aria-hidden="true">
              <div className="dashboard-art-core">
                <UsersRound size={23} />
                <strong>
                  Peer
                  <br />
                  learning
                </strong>
              </div>
              <span />
              <span />
              <span />
              <span />
            </div>
          </section>
          <section className="mt-10">
            <Heading kicker="Your momentum" title="Learning & teaching overview" />
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <OverviewCard
                kind="learning"
                skills={learningSkills}
                loading={skillsQuery.isLoading}
                error={skillsQuery.isError}
              />
              <OverviewCard
                kind="teaching"
                skills={teachingSkills}
                loading={skillsQuery.isLoading}
                error={skillsQuery.isError}
              />
            </div>
          </section>
          <section className="mt-10">
            <Heading kicker="Your activity" title="At a glance" />
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                {
                  label: "Connections",
                  count: dashboardStatisticsQuery.data?.totalConnections,
                  detail: "Accepted connections",
                  loading: dashboardStatisticsQuery.isLoading,
                  error: dashboardStatisticsQuery.isError,
                  href: "/connections",
                  icon: UsersRound,
                },
                {
                  label: "Upcoming sessions",
                  count: dashboardStatisticsQuery.data?.upcomingSessions,
                  detail: upcomingSessions[0]?.title,
                  loading: dashboardStatisticsQuery.isLoading || sessionsQuery.isLoading,
                  error: dashboardStatisticsQuery.isError || sessionsQuery.isError,
                  href: "/skill-exchange",
                  icon: BookOpen,
                },
                {
                  label: "Pending practice tasks",
                  count: dashboardStatisticsQuery.data?.pendingPracticeTasks,
                  detail: pendingTasks[0]?.title,
                  loading: dashboardStatisticsQuery.isLoading || tasksQuery.isLoading,
                  error: dashboardStatisticsQuery.isError || tasksQuery.isError,
                  href: "/practice-tasks",
                  icon: CheckCircle2,
                },
              ].map(({ label, count, detail, loading, error, href, icon: Icon }) => (
                <Link
                  key={label}
                  to={href as never}
                  className="rounded-xl border border-border bg-surface/55 p-5 transition-colors hover:border-cyan/35"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                    <Icon size={16} className="text-cyan" />
                    {label}
                  </span>
                  <strong className="mt-3 block font-display text-3xl">
                    {loading ? "…" : error ? "—" : count}
                  </strong>
                  {error ? (
                    <span className="mt-1 block text-[10px] text-destructive">
                      Could not load this data.
                    </span>
                  ) : !loading && !error ? (
                    <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                      {detail ?? "No items to show"}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </section>
          <section className="mt-10">
            <Heading kicker="Make a move" title="Quick actions" />
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: "Discover Skills",
                  detail: "Find your next mentor",
                  icon: Search,
                  href: "/skill-room",
                  tone: "cyan",
                },
                {
                  label: "Offer a Skill",
                  detail: "Share what you know",
                  icon: Sparkles,
                  href: "/profile",
                  tone: "magenta",
                },
                {
                  label: "View Requests",
                  detail: "Keep exchanges moving",
                  icon: Clock3,
                  href: "/requests",
                  tone: "violet",
                },
                {
                  label: "Open Chats",
                  detail: "Continue conversations",
                  icon: MessageCircle,
                  href: "/chats",
                  tone: "amber",
                },
              ].map(({ label, detail, icon: Icon, href, tone }) => (
                <Link
                  key={label}
                  to={href as never}
                  className="group rounded-xl border border-border bg-surface/55 p-4 transition-all hover:-translate-y-1 hover:border-cyan/35 sm:p-5"
                >
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-lg ${tone === "cyan" ? "bg-cyan/10 text-cyan" : tone === "magenta" ? "bg-magenta/10 text-magenta" : tone === "violet" ? "bg-violet/15 text-[#c7baff]" : "bg-[#f6ca74]/10 text-[#f6ca74]"}`}
                  >
                    <Icon size={17} />
                  </span>
                  <strong className="mt-4 block text-xs sm:text-sm">{label}</strong>
                  <span className="mt-1 hidden text-[10px] text-muted-foreground sm:block">
                    {detail}
                  </span>
                  <ArrowRight
                    size={14}
                    className="mt-3 text-muted-foreground group-hover:text-cyan"
                  />
                </Link>
              ))}
            </div>
          </section>
          <section className="mt-10">
            <Heading
              kicker="Build your circle"
              title="People you may learn from"
              action={
                <Link
                  to="/skill-room"
                  className="hidden items-center gap-1 text-xs font-extrabold text-cyan sm:flex"
                >
                  View all <ChevronRight size={15} />
                </Link>
              }
            />
            {recommendationsQuery.isLoading ? (
              <p className="mt-5 rounded-xl border border-border p-8 text-center text-sm text-muted-foreground">
                Loading recommended peers…
              </p>
            ) : recommendationsQuery.isError ? (
              <p className="mt-5 rounded-xl border border-border p-8 text-center text-sm text-destructive">
                Recommendations could not be loaded.
              </p>
            ) : filteredPeers.length ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {filteredPeers.map((peer) => (
                  <PeerCard
                    key={peer.id}
                    peer={peer}
                    pending={requestMutation.isPending}
                    onConnect={(id) => requestMutation.mutate(id)}
                  />
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                {query
                  ? `No peers match “${query}”. Try another skill or name.`
                  : "No recommended peers are available right now."}
              </p>
            )}
            {actionMessage ? (
              <p
                role="status"
                className={`mt-3 text-xs ${requestMutation.isError ? "text-destructive" : "text-cyan"}`}
              >
                {actionMessage}
              </p>
            ) : null}
          </section>
          <div className="mt-10 grid gap-10 xl:grid-cols-[1.4fr_.8fr]">
            <section>
              <Heading
                kicker="Explore next"
                title="Trending skills"
                action={
                  <Link
                    to="/skill-room"
                    className="hidden items-center gap-1 text-xs font-extrabold text-cyan sm:flex"
                  >
                    Explore skills <ChevronRight size={15} />
                  </Link>
                }
              />
              <p className="mt-5 rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Skill trend data is not available yet.
              </p>
            </section>
            <section>
              <Heading kicker="Stay in the loop" title="Recent activity" />
              <div className="mt-5 rounded-xl border border-border bg-surface/50 p-5">
                {activityQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">Loading recent activity…</p>
                ) : activityQuery.isError ? (
                  <p className="text-xs text-destructive">Recent activity could not be loaded.</p>
                ) : activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No recent activity to show.</p>
                ) : (
                  activities.map((event, index) => (
                    <div key={event.activityId} className="relative flex gap-3 pb-5 last:pb-0">
                      {index < activities.length - 1 ? (
                        <span className="absolute left-[15px] top-8 h-full w-px bg-border" />
                      ) : null}
                      <span className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cyan/10 text-cyan">
                        <Activity size={14} />
                      </span>
                      <div className="min-w-0">
                        <strong className="block text-xs">
                          {event.eventType
                            .replaceAll("_", " ")
                            .toLowerCase()
                            .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                        </strong>
                        <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
                          {event.description}
                        </p>
                        <span className="mt-1 block text-[9px] text-muted-foreground/70">
                          {relativeDate(event.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
