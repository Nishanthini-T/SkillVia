import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronRight,
  Filter,
  GraduationCap,
  Menu,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sidebar } from "@/components/home-dashboard";
import { roomModes, type RoomStudent } from "@/data/skill-room-data";
import { useAuth } from "@/lib/auth-context";
import { connectionQueryKeys, getSentConnectionRequests } from "@/lib/connection-api";
import {
  getSkillCatalog,
  getSkillRoomRecommendations,
  sendSkillRoomConnectionRequest,
  skillCatalogKey,
  skillRoomRecommendationsKey,
  toRoomStudent,
  type SkillCatalogDto,
} from "@/lib/skill-room-api";

const avatarTones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;

type AdvancedFilters = {
  name: string;
  userId: string;
  college: string;
  skill: string;
  category: string;
};

const blankFilters: AdvancedFilters = {
  name: "",
  userId: "",
  college: "",
  skill: "",
  category: "",
};

function Avatar({ student, large = false }: { student: RoomStudent; large?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${avatarTones[student.tone]} ${large ? "h-20 w-20 text-2xl" : "h-11 w-11 text-xs"}`}
    >
      {student.profileImageUrl ? (
        <img src={student.profileImageUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        student.initials
      )}
    </span>
  );
}

function SkillPills({ skills, kind }: { skills: string[]; kind: "teach" | "learn" }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <span
          key={skill}
          className={`rounded-md px-2 py-1 text-[10px] font-bold ${kind === "teach" ? "bg-cyan/9 text-cyan" : "bg-magenta/9 text-magenta"}`}
        >
          {skill}
        </span>
      ))}
      {skills.length === 0 ? (
        <span className="text-[10px] text-muted-foreground">No matched skills listed</span>
      ) : null}
    </div>
  );
}

function StudentCard({
  student,
  pending,
  sending,
  onConnect,
  onPreview,
}: {
  student: RoomStudent;
  pending: boolean;
  sending: boolean;
  onConnect: () => void;
  onPreview: () => void;
}) {
  const academic = [student.college, student.department, student.year].filter(Boolean);
  return (
    <article className="group flex min-h-[390px] flex-col rounded-xl border border-border bg-surface/60 p-5 shadow-[0_16px_42px_color-mix(in_oklab,var(--background)_30%,transparent)] transition-all duration-200 hover:-translate-y-1 hover:border-cyan/35 hover:bg-surface-strong/70">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar student={student} />
          <div>
            <h3 className="text-sm font-bold">{student.name}</h3>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{student.userCode}</p>
          </div>
        </div>
      </div>
      {academic.length ? (
        <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <GraduationCap size={13} className="text-cyan" />
          {academic.join(" ? ")}
        </p>
      ) : null}
      {student.bio ? (
        <p className="mt-4 line-clamp-2 text-[11px] leading-5 text-muted-foreground">
          {student.bio}
        </p>
      ) : null}
      <div className="mt-4">
        <span className="text-[9px] font-extrabold uppercase tracking-[.1em] text-cyan">
          Can teach
        </span>
        <SkillPills skills={student.teaches} kind="teach" />
      </div>
      <div className="mt-3">
        <span className="text-[9px] font-extrabold uppercase tracking-[.1em] text-magenta">
          Wants to learn
        </span>
        <SkillPills skills={student.learns} kind="learn" />
      </div>
      <div className="mt-auto flex gap-2 pt-5">
        <Button
          className="h-9 flex-1 rounded-md text-[11px]"
          disabled={pending || sending}
          onClick={onConnect}
        >
          {sending ? (
            "Sending?"
          ) : pending ? (
            <>
              <Check size={14} /> Pending
            </>
          ) : (
            "Connect"
          )}
        </Button>
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex h-9 items-center justify-center rounded-md border border-border px-3 text-[11px] font-bold text-muted-foreground transition-colors hover:border-cyan/45 hover:text-cyan"
        >
          View Profile
        </button>
        <Link
          to="/chats"
          aria-label={`Message ${student.name}`}
          className="grid h-9 w-9 place-items-center rounded-md border border-border text-muted-foreground hover:border-cyan/45 hover:text-cyan"
        >
          <MessageCircle size={15} />
        </Link>
      </div>
    </article>
  );
}

function ProfilePreview({
  student,
  onClose,
  onConnect,
  pending,
  sending,
}: {
  student: RoomStudent;
  onClose: () => void;
  onConnect: () => void;
  pending: boolean;
  sending: boolean;
}) {
  const academic = [student.college, student.department, student.year].filter(Boolean);
  const more = [
    student.location,
    student.interests,
    student.learningGoals,
    student.preferredLearningStyle,
  ].filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-md">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-cyan/25 bg-surface-strong p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar student={student} large />
            <div>
              <span className="eyebrow">
                <span /> Student profile
              </span>
              <h2 className="mt-2 font-display text-3xl font-semibold">{student.name}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{student.userCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-muted-foreground hover:bg-cyan/10 hover:text-cyan"
            aria-label="Close profile"
          >
            <X size={18} />
          </button>
        </div>
        {student.bio ? (
          <p className="mt-7 text-sm leading-7 text-muted-foreground">{student.bio}</p>
        ) : null}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border/70 bg-background/20 p-4">
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-cyan">
              Can teach
            </span>
            <SkillPills skills={student.teaches} kind="teach" />
          </div>
          <div className="rounded-lg border border-border/70 bg-background/20 p-4">
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-magenta">
              Wants to learn
            </span>
            <SkillPills skills={student.learns} kind="learn" />
          </div>
        </div>
        {academic.length || more.length ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {academic.length ? (
              <div className="rounded-lg border border-border/70 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-[.1em] text-muted-foreground">
                  Academic
                </p>
                <p className="mt-2 text-xs font-semibold">{academic.join(" ? ")}</p>
              </div>
            ) : null}
            {more.length ? (
              <div className="rounded-lg border border-border/70 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-[.1em] text-muted-foreground">
                  About
                </p>
                <p className="mt-2 text-xs leading-5">{more.join(" ? ")}</p>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="mt-8 flex gap-3">
          <Button className="flex-1" disabled={pending || sending} onClick={onConnect}>
            {sending ? (
              "Sending?"
            ) : pending ? (
              <>
                <Check size={15} /> Pending
              </>
            ) : (
              "Send Connection Request"
            )}
          </Button>
          <Link to="/chats" className="action-link action-secondary">
            Message
          </Link>
        </div>
      </div>
    </div>
  );
}

function FilterInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        {label}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none placeholder:text-muted-foreground/55 focus:border-cyan"
      />
    </label>
  );
}

export function SkillRoomPage() {
  const queryClient = useQueryClient();
  const { user, isRestoring } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState<(typeof roomModes)[number]>("Learning");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<AdvancedFilters>(blankFilters);
  const [applied, setApplied] = useState<AdvancedFilters>(blankFilters);
  const [selectedStudent, setSelectedStudent] = useState<RoomStudent | null>(null);
  const [notice, setNotice] = useState("");
  const recommendationsQuery = useQuery({
    queryKey: skillRoomRecommendationsKey,
    queryFn: ({ signal }) => getSkillRoomRecommendations(signal),
    enabled: Boolean(user) && !isRestoring,
  });
  const catalogQuery = useQuery({
    queryKey: skillCatalogKey,
    queryFn: ({ signal }) => getSkillCatalog(signal),
    enabled: Boolean(user) && !isRestoring,
  });
  const sentRequestsQuery = useQuery({
    queryKey: connectionQueryKeys.sent,
    queryFn: ({ signal }) => getSentConnectionRequests(signal),
    enabled: Boolean(user) && !isRestoring,
  });
  const students = useMemo(
    () => recommendationsQuery.data?.map(toRoomStudent) ?? [],
    [recommendationsQuery.data],
  );
  const categories = useMemo(
    () => [...new Set((catalogQuery.data ?? []).map((item) => item.categoryName).filter(Boolean))],
    [catalogQuery.data],
  );
  const categoryBySkill = useMemo(() => {
    const categoryMap = new Map<string, string>();
    for (const skill of catalogQuery.data ?? [])
      categoryMap.set(skill.skillName.toLowerCase(), skill.categoryName);
    return categoryMap;
  }, [catalogQuery.data]);
  const pendingUserIds = useMemo(
    () => new Set((sentRequestsQuery.data ?? []).map((request) => request.receiver.userId)),
    [sentRequestsQuery.data],
  );
  const sendRequestMutation = useMutation({
    mutationFn: (receiverUserId: number) => sendSkillRoomConnectionRequest(receiverUserId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: skillRoomRecommendationsKey }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.sent }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.received }),
      ]);
      setSelectedStudent(null);
      setNotice("Connection request sent.");
    },
  });
  const changeFilter = (key: keyof AdvancedFilters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const clearFilters = () => {
    setFilters(blankFilters);
    setApplied(blankFilters);
    setQuery("");
    setCategory("");
    setMode("Learning");
  };
  const connect = (id: number) => sendRequestMutation.mutate(id);
  const filteredStudents = useMemo(() => {
    const searched = query.trim().toLowerCase();
    const matches = (value: string | null | undefined, target: string) =>
      !target || (value ?? "").toLowerCase().includes(target.toLowerCase());
    const filtered = students.filter((student) => {
      const allSkills = [...student.teaches, ...student.learns];
      const skillCategories = allSkills
        .map((skill) => categoryBySkill.get(skill.toLowerCase()))
        .filter((value): value is string => Boolean(value));
      const searchText = [
        student.name,
        student.userCode,
        String(student.id),
        student.college,
        student.department,
        ...allSkills,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const modeMatch =
        mode === "Learning"
          ? student.teaches.length > 0
          : mode === "Teaching"
            ? student.learns.length > 0
            : student.teaches.length > 0 && student.learns.length > 0;
      return (
        (!searched || searchText.includes(searched)) &&
        modeMatch &&
        (!category || skillCategories.includes(category)) &&
        matches(student.name, applied.name) &&
        matches(student.userCode, applied.userId) &&
        matches(student.college, applied.college) &&
        (!applied.skill || allSkills.some((skill) => matches(skill, applied.skill))) &&
        (!applied.category || skillCategories.includes(applied.category))
      );
    });
    return sort === "Name (A-Z)"
      ? [...filtered].sort((a, b) => a.name.localeCompare(b.name))
      : filtered;
  }, [applied, category, categoryBySkill, mode, query, sort, students]);
  const loading = recommendationsQuery.isPending;
  const recommendationsError = recommendationsQuery.error;

  return (
    <main className="dashboard-page min-h-screen bg-background text-foreground">
      <div className="dashboard-ambient" aria-hidden="true">
        <span />
        <span />
        <i />
        <i />
      </div>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Skill Room" />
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
            <div>
              <span className="hidden text-[10px] font-extrabold uppercase tracking-[.16em] text-cyan sm:block">
                Your workspace
              </span>
              <h1 className="font-display text-xl font-semibold">Skill Room</h1>
            </div>
            <div className="ml-auto hidden items-center gap-2 rounded-lg border border-border bg-surface/55 px-3 py-2 text-[11px] text-muted-foreground md:flex">
              <UsersRound size={15} className="text-cyan" /> Browse current student recommendations
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 sm:pt-10 xl:px-10">
          <section className="relative overflow-hidden rounded-2xl border border-cyan/20 bg-gradient-to-br from-violet/20 via-surface/70 to-magenta/10 p-6 shadow-[0_20px_60px_color-mix(in_oklab,var(--background)_40%,transparent)] sm:p-8">
            <div className="relative z-10 max-w-2xl">
              <span className="eyebrow">
                <span /> Find your next exchange
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Discover peers who move you forward.
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                Discover talented peers, share what you know, and find the perfect learning partner.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <label className="flex h-11 flex-1 items-center gap-2 rounded-lg border border-border bg-background/40 px-3 text-muted-foreground focus-within:border-cyan/55">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by name, User ID or skill..."
                    className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setFiltersOpen((current) => !current)}
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg border px-4 text-xs font-extrabold transition-colors ${filtersOpen ? "border-cyan/50 bg-cyan/10 text-cyan" : "border-border bg-surface/60 text-muted-foreground hover:border-cyan/40 hover:text-cyan"}`}
                >
                  <SlidersHorizontal size={16} /> Filters
                </button>
              </div>
            </div>
            <div className="dashboard-welcome-art" aria-hidden="true">
              <div className="dashboard-art-core">
                <Sparkles size={23} />
                <strong>
                  Find your
                  <br />
                  people
                </strong>
              </div>
              <span />
              <span />
              <span />
              <span />
            </div>
          </section>

          <div className="mt-8 flex gap-2 overflow-x-auto pb-1">
            {["All Students", ...categories].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item === "All Students" ? "" : item)}
                className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-[10px] font-extrabold transition-colors ${(category === "" ? item === "All Students" : category === item) ? "border-cyan/45 bg-cyan/10 text-cyan" : "border-border bg-surface/40 text-muted-foreground hover:border-cyan/30 hover:text-foreground"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface/40 p-4 sm:flex-row sm:items-center">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-[.12em] text-muted-foreground">
                Find a match for
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {roomModes.map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => setMode(item)}
                    className={`rounded-md px-3 py-2 text-xs font-bold transition-colors ${mode === item ? "bg-cyan/10 text-cyan" : "text-muted-foreground hover:bg-cyan/5 hover:text-foreground"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-muted-foreground">Sort by</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-[11px] font-bold text-foreground outline-none focus:border-cyan"
              >
                <option>Recommended</option>
                <option>Name (A-Z)</option>
              </select>
            </div>
          </div>

          {filtersOpen ? (
            <section className="mt-4 rounded-xl border border-cyan/20 bg-surface/55 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <span className="eyebrow">
                    <span /> Refine discovery
                  </span>
                  <h2 className="mt-2 font-display text-lg font-semibold">Advanced filters</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="text-muted-foreground hover:text-cyan"
                >
                  <X size={17} />
                </button>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <FilterInput
                  label="Student name"
                  value={filters.name}
                  onChange={(value) => changeFilter("name", value)}
                  placeholder="e.g. Maya"
                />
                <FilterInput
                  label="Unique User ID"
                  value={filters.userId}
                  onChange={(value) => changeFilter("userId", value)}
                  placeholder="Search by user ID"
                />
                <FilterInput
                  label="College / institution"
                  value={filters.college}
                  onChange={(value) => changeFilter("college", value)}
                  placeholder="Search college"
                />
                <FilterInput
                  label="Skill name"
                  value={filters.skill}
                  onChange={(value) => changeFilter("skill", value)}
                  placeholder="Java, Figma..."
                />
                <FilterSelect
                  label="Skill category"
                  value={filters.category}
                  onChange={(value) => changeFilter("category", value)}
                  options={["", ...categories]}
                  labels={["Any category", ...categories]}
                />
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="action-link action-secondary h-10 text-xs"
                >
                  Clear All
                </button>
                <Button
                  className="h-10 text-xs"
                  onClick={() => {
                    setApplied(filters);
                    setFiltersOpen(false);
                  }}
                >
                  Apply Filters <Filter size={14} />
                </Button>
              </div>
            </section>
          ) : null}

          <div className="mt-10 flex items-end justify-between gap-4">
            <div>
              <span className="eyebrow">
                <span /> Peer-powered discovery
              </span>
              <h2 className="mt-2 font-display text-2xl font-semibold">
                Students you may connect with
              </h2>
            </div>
            <span className="hidden text-xs text-muted-foreground sm:block">
              {filteredStudents.length} matches
            </span>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {loading
              ? Array.from({ length: 6 }, (_, index) => <SkeletonCard key={index} />)
              : filteredStudents.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    pending={pendingUserIds.has(student.id)}
                    sending={
                      sendRequestMutation.isPending && sendRequestMutation.variables === student.id
                    }
                    onConnect={() => connect(student.id)}
                    onPreview={() => setSelectedStudent(student)}
                  />
                ))}
          </div>
          {recommendationsQuery.isError ? (
            <div
              className="mt-5 rounded-xl border border-magenta/30 bg-magenta/5 p-6 text-center"
              role="alert"
            >
              <p className="text-sm text-magenta">
                {recommendationsError instanceof Error
                  ? recommendationsError.message
                  : "Unable to load recommendations."}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => void recommendationsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : !loading && filteredStudents.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-border bg-surface/35 p-12 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-cyan/10 text-cyan">
                <Search size={21} />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold">No peers found</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Try a different search term or clear a filter to discover more SkillVia students.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 text-xs font-extrabold text-cyan"
              >
                Clear filters <ArrowRight size={14} className="ml-1 inline" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {selectedStudent ? (
        <ProfilePreview
          student={selectedStudent}
          pending={pendingUserIds.has(selectedStudent.id)}
          onClose={() => setSelectedStudent(null)}
          onConnect={() => connect(selectedStudent.id)}
          sending={
            sendRequestMutation.isPending && sendRequestMutation.variables === selectedStudent.id
          }
        />
      ) : null}
      {sentRequestsQuery.isError ? (
        <div
          className="fixed bottom-5 left-5 z-[60] flex items-center gap-3 rounded-lg border border-magenta/30 bg-popover px-4 py-3 text-xs text-magenta"
          role="alert"
        >
          <span>Request status could not be loaded.</span>
          <button className="font-bold underline" onClick={() => void sentRequestsQuery.refetch()}>
            Retry
          </button>
        </div>
      ) : null}
      {catalogQuery.isError ? (
        <div
          className="fixed bottom-5 left-5 z-[60] flex items-center gap-3 rounded-lg border border-magenta/30 bg-popover px-4 py-3 text-xs text-magenta"
          role="alert"
        >
          <span>Skill categories could not be loaded.</span>
          <button className="font-bold underline" onClick={() => void catalogQuery.refetch()}>
            Retry
          </button>
        </div>
      ) : null}
      {sendRequestMutation.isError ? (
        <div
          className="fixed bottom-5 right-5 z-[60] rounded-lg border border-magenta/30 bg-popover px-4 py-3 text-xs text-magenta"
          role="alert"
        >
          {sendRequestMutation.error instanceof Error
            ? sendRequestMutation.error.message
            : "Could not send connection request."}
        </div>
      ) : null}
      {notice ? (
        <div className="fixed bottom-5 right-5 z-[60] rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs">
          {notice}
          <button onClick={() => setNotice("")} className="ml-2 text-muted-foreground">
            <X size={13} />
          </button>
        </div>
      ) : null}
    </main>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  labels = options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  labels?: string[];
}) {
  return (
    <label>
      <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none focus:border-cyan"
      >
        {options.map((option, index) => (
          <option key={option} value={option}>
            {labels[index]}
          </option>
        ))}
      </select>
    </label>
  );
}

function SkeletonCard() {
  return (
    <div className="min-h-[390px] animate-pulse rounded-xl border border-border bg-surface/40 p-5">
      <div className="flex gap-3">
        <span className="h-11 w-11 rounded-full bg-border/70" />
        <div className="flex-1">
          <span className="block h-3 w-28 rounded bg-border/70" />
          <span className="mt-2 block h-2 w-16 rounded bg-border/50" />
        </div>
      </div>
      <span className="mt-7 block h-2 w-4/5 rounded bg-border/60" />
      <span className="mt-3 block h-2 w-3/5 rounded bg-border/50" />
      <span className="mt-8 block h-2 w-20 rounded bg-border/60" />
      <div className="mt-3 flex gap-2">
        <span className="h-6 w-20 rounded bg-border/50" />
        <span className="h-6 w-24 rounded bg-border/50" />
      </div>
      <span className="mt-8 block h-2 w-24 rounded bg-border/50" />
      <span className="mt-5 block h-9 rounded bg-border/60" />
    </div>
  );
}
