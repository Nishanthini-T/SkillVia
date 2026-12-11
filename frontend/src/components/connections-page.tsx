import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  Check,
  ChevronRight,
  ExternalLink,
  Filter,
  Link2,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Search,
  Star,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import { Sidebar } from "@/components/home-dashboard";
import { PaginationControls } from "@/components/pagination-controls";
import { Button } from "@/components/ui/button";
import type { Connection, ConnectionTone } from "@/data/connections-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAuth } from "@/lib/auth-context";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import {
  connectionQueryKeys,
  connectionStatsQueryKey,
  getAcceptedConnectionsPage,
  getAcceptedConnectionFilterOptions,
  getPeerProfile,
  removeConnection as removeConnectionRequest,
  toConnection,
} from "@/lib/connection-api";

const tones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;
function partnerType(connection: Connection) {
  return connection.mode;
}

function Avatar({
  initials,
  tone,
  imageUrl,
  size = "md",
}: {
  initials: string;
  tone: ConnectionTone;
  imageUrl?: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "h-9 w-9 text-[10px]", md: "h-12 w-12 text-xs", lg: "h-16 w-16 text-base" };
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${sizes[size]} ${tones[tone]}`}
    >
      {initials}
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
    </span>
  );
}

function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-border/80 bg-popover shadow-2xl shadow-black/40 ${wide ? "max-w-2xl" : "max-w-md"}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/70 bg-popover/95 px-5 py-4 backdrop-blur">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ProfileModal({
  connection,
  onClose,
  onMessage,
  onSchedule,
}: {
  connection: Connection;
  onClose: () => void;
  onMessage: () => void;
  onSchedule: () => void;
}) {
  const peerProfileQuery = useQuery({
    queryKey: ["peer-profile", connection.peerId],
    queryFn: ({ signal }) => getPeerProfile(connection.peerId, signal),
  });
  const peerProfile = peerProfileQuery.data;
  const preferences = peerProfile?.preferences;
  const preferenceDetails = [
    preferences?.learningMode
      ? preferences.learningMode[0] + preferences.learningMode.slice(1).toLowerCase()
      : null,
    preferences?.sessionDuration ? `${preferences.sessionDuration} minutes` : null,
    preferences?.communicationPlatform,
  ].filter((detail): detail is string => Boolean(detail));
  const profileLinks = (peerProfile?.publicLinks ?? []).filter((link) => link.url?.trim());

  return (
    <Modal title="Connection profile" onClose={onClose} wide>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-center gap-4">
          <Avatar
            initials={connection.initials}
            tone={connection.tone}
            imageUrl={connection.profileImageUrl}
            size="lg"
          />
          <div>
            <h3 className="font-display text-xl font-semibold">
              {peerProfile?.fullName ?? connection.name}
            </h3>
            <p className="mt-1 text-xs text-cyan">{connection.userId}</p>
            {peerProfile?.college || peerProfile?.department || peerProfile?.year ? (
              <p className="mt-1 text-[10px] text-muted-foreground">
                {[peerProfile.college, peerProfile.department, peerProfile.year]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onMessage}>
            <MessageCircle size={14} /> Message
          </Button>
          <Button size="sm" onClick={onSchedule}>
            <CalendarDays size={14} /> Schedule Exchange
          </Button>
        </div>
      </div>
      {peerProfileQuery.isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading connected profile…</p>
      ) : peerProfileQuery.isError ? (
        <div className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {peerProfileQuery.error instanceof Error
            ? peerProfileQuery.error.message
            : "Connected profile could not be loaded."}
          <Button
            variant="outline"
            size="sm"
            className="ml-3"
            onClick={() => void peerProfileQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : peerProfile ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className="eyebrow">
              <span /> About me
            </p>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              {peerProfile.bio || "No bio has been added yet."}
            </p>
            {[
              peerProfile.location,
              peerProfile.interests,
              peerProfile.learningGoals,
              peerProfile.preferredLearningStyle,
            ].filter(Boolean).length ? (
              <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                {peerProfile.location ? <span>{peerProfile.location}</span> : null}
                {peerProfile.interests ? <span>Interests: {peerProfile.interests}</span> : null}
                {peerProfile.learningGoals ? (
                  <span>Learning goals: {peerProfile.learningGoals}</span>
                ) : null}
                {peerProfile.preferredLearningStyle ? (
                  <span>Learning style: {peerProfile.preferredLearningStyle}</span>
                ) : null}
              </div>
            ) : null}
          </div>
          <div>
            <p className="eyebrow">
              <span /> Skills they can teach
            </p>
            <div className="mt-3 grid gap-2">
              {peerProfile.teachingSkills.map((skill) => (
                <div
                  key={skill.skillId}
                  className="flex items-center justify-between rounded-lg border border-cyan/20 bg-cyan/5 px-3 py-2 text-xs"
                >
                  <span className="text-cyan">{skill.skillName}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {skill.proficiencyLevel[0] + skill.proficiencyLevel.slice(1).toLowerCase()}
                  </span>
                </div>
              ))}
              {peerProfile.teachingSkills.length === 0 ? (
                <p className="text-xs text-muted-foreground">No teaching skills listed.</p>
              ) : null}
            </div>
          </div>
          <div>
            <p className="eyebrow">
              <span /> Skills they want to learn
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {peerProfile.learningSkills.map((skill) => (
                <span
                  key={skill.skillId}
                  className="rounded-full border border-violet/25 bg-violet/8 px-3 py-1.5 text-[10px] text-[#c7baff]"
                >
                  {skill.skillName}
                </span>
              ))}
              {peerProfile.learningSkills.length === 0 ? (
                <p className="text-xs text-muted-foreground">No learning skills listed.</p>
              ) : null}
            </div>
          </div>
          <div>
            <p className="eyebrow">
              <span /> Feedback summary
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Star className="fill-[#f6ca74] text-[#f6ca74]" size={17} />
              {connection.rating != null ? (
                <>
                  <strong>{connection.rating.toFixed(1)}</strong>
                  <span className="text-[10px] text-muted-foreground">
                    trusted SkillVia partner
                  </span>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Feedback summary is not available
                </span>
              )}
            </div>
          </div>
          <div>
            <p className="eyebrow">
              <span /> Learning preferences
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {preferenceDetails.length
                ? preferenceDetails.join(" · ")
                : "No preferences provided."}
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="eyebrow">
              <span /> Professional links
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {profileLinks.map((link) => (
                <a
                  key={`${link.linkType}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/30 px-3 py-1.5 text-[10px] text-muted-foreground hover:text-foreground"
                >
                  <Link2 size={11} /> {link.linkType[0] + link.linkType.slice(1).toLowerCase()}
                </a>
              ))}
              {profileLinks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No public links provided.</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function ConnectionCard({
  connection,
  onProfile,
  onRemove,
  onMessage,
  onSchedule,
}: {
  connection: Connection;
  onProfile: () => void;
  onRemove: () => void;
  onMessage: () => void;
  onSchedule: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const type = partnerType(connection);
  return (
    <article className="relative rounded-xl border border-border/70 bg-surface/55 p-5 transition-all hover:-translate-y-0.5 hover:border-cyan/35 hover:shadow-lg hover:shadow-cyan/5">
      <div className="flex items-start gap-3">
        <div className="relative">
          <Avatar
            initials={connection.initials}
            tone={connection.tone}
            imageUrl={connection.profileImageUrl}
          />
          {connection.online != null ? (
            <span
              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background ${connection.online ? "bg-[#71e6b0]" : "bg-muted-foreground/45"}`}
            />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold">{connection.name}</h3>
              <p className="mt-1 text-[10px] text-cyan">{connection.userId}</p>
            </div>
            <div className="relative">
              <button
                onClick={() => setMenuOpen((open) => !open)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-cyan/10 hover:text-cyan"
                aria-label="More options"
              >
                <MoreHorizontal size={18} />
              </button>
              {menuOpen ? (
                <div className="absolute right-0 top-9 z-20 w-48 rounded-lg border border-border bg-popover p-1 shadow-xl">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onProfile();
                    }}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-cyan/10"
                  >
                    <UserRound size={14} /> View Profile
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onMessage();
                    }}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-cyan/10"
                  >
                    <MessageCircle size={14} /> Message
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onSchedule();
                    }}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs hover:bg-cyan/10"
                  >
                    <CalendarDays size={14} /> Schedule Exchange
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onRemove();
                    }}
                    className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs text-magenta hover:bg-magenta/10"
                  >
                    <Trash2 size={14} /> Remove Connection
                  </button>
                </div>
              ) : null}
            </div>
          </div>
          {connection.college || connection.department || connection.year ? (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {[connection.college, connection.department, connection.year]
                .filter(Boolean)
                .join(", ")}
            </p>
          ) : null}
        </div>
      </div>
      {connection.bio ? (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">{connection.bio}</p>
      ) : null}
      <div className="mt-4 grid gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.14em] text-muted-foreground">
            They can teach
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {connection.teaches.map((skill) => (
              <span
                key={skill.name}
                className="rounded-full border border-cyan/20 bg-cyan/7 px-2 py-1 text-[9px] text-cyan"
              >
                {skill.name} · {skill.level}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.14em] text-muted-foreground">
            They want to learn
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {connection.learns.map((skill) => (
              <span
                key={skill.name}
                className="rounded-full border border-violet/20 bg-violet/7 px-2 py-1 text-[9px] text-[#c7baff]"
              >
                {skill.name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
        <span className="rounded-full border border-cyan/25 bg-cyan/8 px-2.5 py-1 text-[9px] font-bold text-cyan">
          {type} Partner
        </span>
        {connection.rating != null ? (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Star size={12} className="fill-[#f6ca74] text-[#f6ca74]" /> {connection.rating}
          </span>
        ) : null}
        {connection.availability ? (
          <span className="text-[10px] text-muted-foreground">{connection.availability}</span>
        ) : null}
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={onProfile}>
          View Profile
        </Button>
        <Button size="sm" className="flex-1" onClick={onMessage}>
          <MessageCircle size={13} /> Message
        </Button>
      </div>
    </article>
  );
}

export function ConnectionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState("All Connections");
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query);
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("All categories");
  const [skill, setSkill] = useState("All skills");
  const [college, setCollege] = useState("All colleges");
  const [department, setDepartment] = useState("All departments");
  const [availability, setAvailability] = useState("All availability");
  const [rating, setRating] = useState("Any rating");
  const [sort, setSort] = useState("Recently Connected");
  const filterOptionsQuery = useQuery({
    queryKey: [...connectionQueryKeys.accepted, "filter-options"],
    queryFn: ({ signal }) => getAcceptedConnectionFilterOptions(signal),
    enabled: Boolean(user),
  });
  const connectionsQuery = useQuery({
    queryKey: [
      ...connectionQueryKeys.accepted,
      "page",
      page,
      search,
      category,
      skill,
      college,
      department,
      availability,
      rating,
      sort,
    ],
    queryFn: ({ signal }) =>
      getAcceptedConnectionsPage(
        {
          page,
          size: DEFAULT_PAGE_SIZE,
          search,
          sort: sort === "Name (A–Z)" ? "peerName" : "connectedAt",
          direction: sort === "Name (A–Z)" ? "asc" : "desc",
          status: "ACCEPTED",
          ...(category !== "All categories" ? { category } : {}),
          ...(skill !== "All skills" ? { skill } : {}),
          ...(college !== "All colleges" ? { college } : {}),
          ...(department !== "All departments" ? { department } : {}),
          ...(availability !== "All availability" ? { availability } : {}),
          ...(rating !== "Any rating" ? { minimumRating: rating } : {}),
        },
        signal,
      ),
    enabled: Boolean(user),
  });
  const connections = useMemo(
    () =>
      connectionsQuery.data?.content.map((item) => toConnection(item, user?.userId ?? -1)) ?? [],
    [connectionsQuery.data?.content, user?.userId],
  );
  const removeMutation = useMutation({
    mutationFn: (connectionId: number) => removeConnectionRequest(connectionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.accepted }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.received }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.sent }),
        queryClient.invalidateQueries({ queryKey: connectionStatsQueryKey }),
      ]);
      setRemoveId(null);
      setPage(0);
      setNotice("Connection removed");
    },
  });
  const [profile, setProfile] = useState<Connection | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const categories = ["All categories", ...(filterOptionsQuery.data?.categories ?? [])];
  const skills = ["All skills", ...(filterOptionsQuery.data?.skills ?? [])];
  const colleges = ["All colleges", ...(filterOptionsQuery.data?.colleges ?? [])];
  const departments = ["All departments", ...(filterOptionsQuery.data?.departments ?? [])];
  const availabilities = ["All availability", ...(filterOptionsQuery.data?.availability ?? [])];
  const ratings = ["Any rating", ...(filterOptionsQuery.data?.minimumRatings ?? [])];
  const clearFilters = () => {
    setPage(0);
    setQuery("");
    setCategory("All categories");
    setSkill("All skills");
    setCollege("All colleges");
    setDepartment("All departments");
    setAvailability("All availability");
    setRating("Any rating");
    setTab("All Connections");
  };
  const removeConnection = () => {
    if (!removeId) return;
    removeMutation.mutate(Number(removeId));
  };
  const selectedRemove = connections.find((item) => item.id === removeId);
  const goTo = (path: string) => {
    navigate({ to: path as "/chats" | "/skill-exchange" });
  };
  const statsReady = connectionsQuery.isSuccess;
  const connectionsError =
    connectionsQuery.error instanceof Error
      ? connectionsQuery.error.message
      : "Unable to load connections.";
  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Connections" />
      <main className="min-h-screen lg:pl-[268px]">
        <div className="mx-auto max-w-[1640px] px-4 py-5 sm:px-6 lg:px-10 lg:py-7">
          <header className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="mt-1 lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation"
              >
                <Menu size={19} />
              </Button>
              <div>
                <span className="eyebrow">
                  <span /> Your learning network
                </span>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  My Connections
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Build meaningful learning relationships and grow together.
                </p>
              </div>
            </div>
            <Button className="mt-1" onClick={() => goTo("/skill-room")}>
              <UsersRound size={16} /> <span className="hidden sm:inline">Discover Students</span>
            </Button>
          </header>
          <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
              <p className="text-[10px] text-muted-foreground">Total connections</p>
              <p className="mt-2 font-display text-2xl font-semibold">
                {statsReady ? (connectionsQuery.data?.totalElements ?? 0) : "—"}
              </p>
              <p className="mt-1 text-[10px] text-cyan">Accepted relationships</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
              <p className="text-[10px] text-muted-foreground">Active learning partners</p>
              <p className="mt-2 font-display text-2xl font-semibold">N/A</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Peers who teach your goals</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
              <p className="text-[10px] text-muted-foreground">Active teaching partners</p>
              <p className="mt-2 font-display text-2xl font-semibold">N/A</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Peers learning your skills</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
              <p className="text-[10px] text-muted-foreground">Mutual partners</p>
              <p className="mt-2 font-display text-2xl font-semibold">N/A</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Learning in both directions</p>
            </div>
          </section>
          <section className="mt-8 rounded-2xl border border-border/70 bg-surface/25 p-4 sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex gap-1 overflow-x-auto">
                {["All Connections"].map((item) => (
                  <button
                    key={item}
                    onClick={() => setTab(item)}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${tab === item ? "bg-cyan text-background" : "text-muted-foreground hover:bg-cyan/8 hover:text-foreground"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <select
                value={sort}
                onChange={(event) => {
                  setPage(0);
                  setSort(event.target.value);
                }}
                className="h-9 rounded-lg border border-border bg-background/45 px-3 text-xs outline-none"
              >
                <option>Recently Connected</option>
                <option>Name (A–Z)</option>
              </select>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              <div className="relative sm:col-span-2 lg:col-span-3 xl:col-span-1">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={14}
                />
                <input
                  value={query}
                  onChange={(event) => {
                    setPage(0);
                    setQuery(event.target.value);
                  }}
                  placeholder="Search by name, ID or skill..."
                  className="h-9 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
                />
              </div>
              {[
                [category, setCategory, categories],
                [skill, setSkill, skills],
                [college, setCollege, colleges],
                [department, setDepartment, departments],
                [availability, setAvailability, availabilities],
                [rating, setRating, ratings],
              ].map(([value, setter, options]) => (
                <select
                  key={value as string}
                  value={value as string}
                  onChange={(event) => {
                    setPage(0);
                    (setter as (value: string) => void)(event.target.value);
                  }}
                  className="h-9 min-w-0 rounded-lg border border-border bg-background/45 px-3 text-xs outline-none"
                >
                  {(options as string[]).map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Filter size={13} className="text-cyan" />{" "}
                {connectionsQuery.data?.totalElements ?? 0} accepted connections
              </span>
              <button
                onClick={clearFilters}
                className="text-[10px] font-bold text-cyan hover:underline"
              >
                Clear Filters
              </button>
            </div>
          </section>
          <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="grid gap-4 md:grid-cols-2">
              {connectionsQuery.isPending ? (
                <div
                  className="col-span-full rounded-xl border border-border p-10 text-center text-sm text-muted-foreground"
                  role="status"
                >
                  Loading connections…
                </div>
              ) : connectionsQuery.isError ? (
                <div
                  className="col-span-full rounded-xl border border-magenta/30 bg-magenta/5 p-8 text-center"
                  role="alert"
                >
                  <p className="text-sm text-magenta">{connectionsError}</p>
                  <Button
                    className="mt-4"
                    variant="outline"
                    onClick={() => void connectionsQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : connections.length ? (
                connections.map((connection) => (
                  <ConnectionCard
                    key={connection.id}
                    connection={connection}
                    onProfile={() => setProfile(connection)}
                    onRemove={() => setRemoveId(connection.id)}
                    onMessage={() => goTo("/chats")}
                    onSchedule={() => goTo("/skill-exchange")}
                  />
                ))
              ) : (
                <div className="col-span-full rounded-xl border border-dashed border-border p-10 text-center">
                  <UsersRound className="mx-auto text-cyan/70" size={30} />
                  <h2 className="mt-3 font-display text-lg font-semibold">No connections found</h2>
                  <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-muted-foreground">
                    Try clearing your filters or discover students who share your learning
                    interests.
                  </p>
                  <Button className="mt-4" onClick={clearFilters}>
                    Clear Filters
                  </Button>
                </div>
              )}
            </div>
            <PaginationControls
              result={connectionsQuery.data}
              onPageChange={setPage}
              className="mt-5"
            />
            <aside className="h-fit rounded-xl border border-border/70 bg-surface/55 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow">
                    <span /> Timeline
                  </p>
                  <h2 className="mt-2 font-display text-lg font-semibold">Recent activity</h2>
                </div>
                <ClockIcon />
              </div>
              <div className="mt-5 grid gap-5">
                <p className="text-xs text-muted-foreground">
                  Connection activity is not available yet.
                </p>
              </div>
            </aside>
          </section>
        </div>
      </main>
      {profile ? (
        <ProfileModal
          connection={profile}
          onClose={() => setProfile(null)}
          onMessage={() => goTo("/chats")}
          onSchedule={() => goTo("/skill-exchange")}
        />
      ) : null}
      {selectedRemove ? (
        <Modal title="Remove connection?" onClose={() => setRemoveId(null)}>
          <div className="rounded-xl border border-magenta/25 bg-magenta/8 p-4">
            <p className="text-sm font-semibold">Remove {selectedRemove.name}?</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Removing this connection will end your current learning relationship and access to
              connection-based interactions.
            </p>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRemoveId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={removeConnection}
              disabled={removeMutation.isPending}
            >
              <Trash2 size={15} /> Remove
            </Button>
            {removeMutation.isError ? (
              <p className="mt-3 text-xs text-magenta" role="alert">
                {removeMutation.error.message}
              </p>
            ) : null}
          </div>
        </Modal>
      ) : null}
      {notice ? (
        <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs shadow-xl">
          <Check size={15} className="text-cyan" /> {notice}
          <button onClick={() => setNotice("")} className="ml-2 text-muted-foreground">
            <X size={13} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ClockIcon() {
  return (
    <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan/10 text-cyan">
      <span className="text-xs">◷</span>
    </span>
  );
}
