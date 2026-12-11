import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Filter,
  Link2,
  Menu,
  MessageCircle,
  Search,
  Star,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import { Sidebar } from "@/components/home-dashboard";
import { Button } from "@/components/ui/button";
import type { ConnectionRequest, RequestStatus, RequestTone } from "@/data/requests-data";
import { useAuth } from "@/lib/auth-context";
import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  connectionQueryKeys,
  connectionStatsQueryKey,
  getAcceptedConnections,
  getReceivedConnectionRequests,
  getSentConnectionRequests,
  rejectConnectionRequest,
  toConnectionRequest,
} from "@/lib/connection-api";

const tones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;
const statusStyles: Record<RequestStatus, string> = {
  Pending: "border-[#f6ca74]/25 bg-[#f6ca74]/8 text-[#f6ca74]",
  Accepted: "border-[#71e6b0]/25 bg-[#71e6b0]/8 text-[#71e6b0]",
  Declined: "border-magenta/25 bg-magenta/8 text-magenta",
  Cancelled: "border-border bg-background/40 text-muted-foreground",
};

function Avatar({
  initials,
  tone,
  imageUrl,
  size = "md",
}: {
  initials: string;
  tone: RequestTone;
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
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X size={18} />
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
function Status({ status }: { status: RequestStatus }) {
  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-[9px] font-bold ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}

function ProfileModal({
  request,
  onClose,
  onAccept,
  onDecline,
  onMessage,
  onSchedule,
}: {
  request: ConnectionRequest;
  onClose: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onMessage: () => void;
  onSchedule: () => void;
}) {
  const pending = request.status === "Pending";
  return (
    <Modal title="Student profile" onClose={onClose} wide>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar
            initials={request.student.initials}
            tone={request.student.tone}
            imageUrl={request.student.profileImageUrl}
            size="lg"
          />
          <div>
            <h3 className="font-display text-xl font-semibold">{request.student.name}</h3>
            <p className="mt-1 text-xs text-cyan">{request.student.userId}</p>
            {request.student.college || request.student.department || request.student.year ? (
              <p className="mt-1 text-[10px] text-muted-foreground">
                {[request.student.college, request.student.department, request.student.year]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            ) : null}
          </div>
        </div>
        <Status status={request.status} />
      </div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <p className="eyebrow">
            <span /> About me
          </p>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">{request.student.bio}</p>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Skills they can teach
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {request.student.teaches.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-cyan/25 bg-cyan/8 px-3 py-1.5 text-[10px] text-cyan"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Skills they want to learn
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {request.student.learns.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-violet/25 bg-violet/8 px-3 py-1.5 text-[10px] text-[#c7baff]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Trust & availability
          </p>
          <p className="mt-2 flex items-center gap-2 text-xs">
            {request.student.rating != null ? (
              <>
                <Star size={14} className="fill-[#f6ca74] text-[#f6ca74]" />{" "}
                {request.student.rating.toFixed(1)} rating
              </>
            ) : null}
            {request.student.availability ||
              (request.student.rating == null ? "Profile details are not available." : "")}
          </p>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Preferences
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{request.student.preferences}</p>
        </div>
        <div className="sm:col-span-2">
          <p className="eyebrow">
            <span /> Professional links
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={request.student.portfolio}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-cyan/25 bg-cyan/8 px-3 py-1.5 text-[10px] text-cyan"
            >
              Portfolio <ExternalLink size={11} />
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/30 px-3 py-1.5 text-[10px] text-muted-foreground"
            >
              <Link2 size={11} /> GitHub
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/30 px-3 py-1.5 text-[10px] text-muted-foreground"
            >
              <Link2 size={11} /> LinkedIn
            </a>
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border/70 pt-4">
        {pending && request.direction === "Received" ? (
          <>
            <Button variant="ghost" onClick={onDecline}>
              Decline
            </Button>
            <Button onClick={onAccept}>
              <Check size={15} /> Accept Request
            </Button>
          </>
        ) : null}
        {request.status === "Accepted" ? (
          <>
            <Button variant="outline" onClick={onMessage}>
              <MessageCircle size={15} /> Message
            </Button>
            <Button onClick={onSchedule}>
              <CalendarDays size={15} /> Schedule Exchange
            </Button>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

function RequestCard({
  request,
  onProfile,
  onAccept,
  onDecline,
  onCancel,
  onMessage,
  onSchedule,
}: {
  request: ConnectionRequest;
  onProfile: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  onMessage: () => void;
  onSchedule: () => void;
}) {
  const isReceived = request.direction === "Received";
  return (
    <article className="rounded-xl border border-border/70 bg-surface/55 p-5 transition-all hover:-translate-y-0.5 hover:border-cyan/30">
      <div className="flex items-start gap-3">
        <Avatar
          initials={request.student.initials}
          tone={request.student.tone}
          imageUrl={request.student.profileImageUrl}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold">{request.student.name}</h3>
              <p className="mt-1 text-[10px] text-cyan">{request.student.userId}</p>
            </div>
            <Status status={request.status} />
          </div>
          {request.student.college || request.student.department || request.student.year ? (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {[request.student.college, request.student.department, request.student.year]
                .filter(Boolean)
                .join(", ")}
            </p>
          ) : null}
        </div>
      </div>
      {request.student.bio ? (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">{request.student.bio}</p>
      ) : null}
      <div className="mt-4 grid gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.14em] text-muted-foreground">
            Can teach
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {request.student.teaches.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-cyan/20 bg-cyan/7 px-2 py-1 text-[9px] text-cyan"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[.14em] text-muted-foreground">
            Wants to learn
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {request.student.learns.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-violet/20 bg-violet/7 px-2 py-1 text-[9px] text-[#c7baff]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      </div>
      {isReceived && request.status === "Pending" ? (
        <p className="mt-4 rounded-lg border border-cyan/15 bg-cyan/5 p-3 text-[10px] leading-5 text-muted-foreground">
          <span className="font-bold text-cyan">Why connect?</span> {request.reason}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border/60 pt-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <CalendarDays size={12} className="text-cyan" /> {request.date}
        </span>
        {request.student.rating != null ? (
          <span className="flex items-center gap-1">
            <Star size={12} className="fill-[#f6ca74] text-[#f6ca74]" /> {request.student.rating}
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onProfile}>
          View Profile
        </Button>
        {isReceived && request.status === "Pending" ? (
          <>
            <Button size="sm" onClick={onAccept}>
              <Check size={13} /> Accept
            </Button>
            <Button variant="ghost" size="sm" onClick={onDecline}>
              Decline
            </Button>
          </>
        ) : null}
        {!isReceived && request.status === "Pending" ? (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <Trash2 size={13} /> Cancel Request
          </Button>
        ) : null}
        {request.status === "Accepted" ? (
          <>
            <Button size="sm" onClick={onMessage}>
              <MessageCircle size={13} /> Message
            </Button>
            <Button variant="ghost" size="sm" onClick={onSchedule}>
              <CalendarDays size={13} /> Schedule
            </Button>
          </>
        ) : null}
      </div>
    </article>
  );
}

export function RequestsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const receivedQuery = useQuery({
    queryKey: connectionQueryKeys.received,
    queryFn: ({ signal }) => getReceivedConnectionRequests(signal),
    enabled: Boolean(user),
  });
  const sentQuery = useQuery({
    queryKey: connectionQueryKeys.sent,
    queryFn: ({ signal }) => getSentConnectionRequests(signal),
    enabled: Boolean(user),
  });
  const acceptedQuery = useQuery({
    queryKey: connectionQueryKeys.accepted,
    queryFn: ({ signal }) => getAcceptedConnections(signal),
    enabled: Boolean(user),
  });
  const requests = useMemo(() => {
    if (!user) return [];
    const received = receivedQuery.data?.map((item) => toConnectionRequest(item, "Received")) ?? [];
    const sent = sentQuery.data?.map((item) => toConnectionRequest(item, "Sent")) ?? [];
    const accepted =
      acceptedQuery.data?.map((item) =>
        toConnectionRequest(item, item.sender.userId === user.userId ? "Sent" : "Received"),
      ) ?? [];
    return [...received, ...sent, ...accepted];
  }, [receivedQuery.data, sentQuery.data, acceptedQuery.data, user]);
  const [tab, setTab] = useState("All Requests");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [skill, setSkill] = useState("All skills");
  const [college, setCollege] = useState("All colleges");
  const [status, setStatus] = useState("All statuses");
  const [sort, setSort] = useState("Newest First");
  const [profile, setProfile] = useState<ConnectionRequest | null>(null);
  const [confirm, setConfirm] = useState<{
    request: ConnectionRequest;
    action: "accept" | "decline" | "cancel";
  } | null>(null);
  const [notice, setNotice] = useState("");
  const requestMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "accept" | "decline" | "cancel" }) => {
      if (action === "accept") await acceptConnectionRequest(id);
      else if (action === "decline") await rejectConnectionRequest(id);
      else await cancelConnectionRequest(id);
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.received }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.sent }),
        queryClient.invalidateQueries({ queryKey: connectionQueryKeys.accepted }),
        queryClient.invalidateQueries({ queryKey: connectionStatsQueryKey }),
      ]);
      setConfirm(null);
      setProfile(null);
      setNotice(
        variables.action === "accept"
          ? "Connection established successfully!"
          : variables.action === "decline"
            ? "Request declined"
            : "Request cancelled",
      );
    },
  });
  const categories = [
    "All categories",
    ...new Set(requests.flatMap((request) => request.student.categories)),
  ];
  const skills = [
    "All skills",
    ...new Set(
      requests.flatMap((request) => [...request.student.teaches, ...request.student.learns]),
    ),
  ];
  const colleges = ["All colleges", ...new Set(requests.map((request) => request.student.college))];
  const visible = useMemo(
    () =>
      [...requests]
        .filter((request) => {
          const student = request.student;
          const allSkills = [...student.teaches, ...student.learns];
          const tabMatch =
            tab === "All Requests" ||
            (tab === "Received" &&
              request.direction === "Received" &&
              request.status === "Pending") ||
            (tab === "Sent" && request.direction === "Sent" && request.status === "Pending") ||
            (tab === "Accepted" && request.status === "Accepted") ||
            (tab === "Declined" &&
              (request.status === "Declined" || request.status === "Cancelled"));
          return (
            `${student.name} ${student.userId} ${allSkills.join(" ")}`
              .toLowerCase()
              .includes(query.toLowerCase()) &&
            tabMatch &&
            (category === "All categories" || student.categories.includes(category)) &&
            (skill === "All skills" || allSkills.includes(skill)) &&
            (college === "All colleges" || student.college === college) &&
            (status === "All statuses" || request.status === status)
          );
        })
        .sort((a, b) =>
          sort === "Oldest First" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
        ),
    [requests, tab, query, category, skill, college, status, sort],
  );
  const clearFilters = () => {
    setQuery("");
    setCategory("All categories");
    setSkill("All skills");
    setCollege("All colleges");
    setStatus("All statuses");
    setTab("All Requests");
  };
  const actionRequest = () => {
    if (!confirm) return;
    requestMutation.mutate({ id: Number(confirm.request.id), action: confirm.action });
  };
  const goTo = (path: string) => {
    navigate({ to: path as "/skill-room" | "/chats" | "/skill-exchange" });
  };
  const requestsLoading = receivedQuery.isPending || sentQuery.isPending || acceptedQuery.isPending;
  const requestsError = receivedQuery.error ?? sentQuery.error ?? acceptedQuery.error;
  const incoming = requests.filter(
    (request) => request.direction === "Received" && request.status === "Pending",
  ).length;
  const outgoing = requests.filter(
    (request) => request.direction === "Sent" && request.status === "Pending",
  ).length;
  const pending = requests.filter((request) => request.status === "Pending").length;
  const accepted = requests.filter((request) => request.status === "Accepted").length;
  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Requests" />
      <main className="min-h-screen lg:pl-[268px]">
        <div className="mx-auto max-w-[1640px] px-4 py-5 sm:px-6 lg:px-10 lg:py-7">
          <header className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="mt-1 lg:hidden"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu size={19} />
              </Button>
              <div>
                <span className="eyebrow">
                  <span /> Find your people
                </span>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Connection Requests
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                  Manage your learning connections and connect with students who share your
                  interests.
                </p>
              </div>
            </div>
            <Button onClick={() => goTo("/skill-room")}>
              <UsersRound size={16} /> <span className="hidden sm:inline">Discover Students</span>
            </Button>
          </header>
          {requestsError ? (
            <div
              className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-magenta/30 bg-magenta/5 p-4"
              role="alert"
            >
              <p className="text-sm text-magenta">
                {requestsError instanceof Error
                  ? requestsError.message
                  : "Unable to load connection requests."}
              </p>
              <Button
                variant="outline"
                onClick={() =>
                  void Promise.all([
                    receivedQuery.refetch(),
                    sentQuery.refetch(),
                    acceptedQuery.refetch(),
                  ])
                }
              >
                Try again
              </Button>
            </div>
          ) : null}
          <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Incoming requests"
              value={requestsLoading || requestsError ? "..." : incoming}
              detail="From other students"
            />
            <Stat
              label="Outgoing requests"
              value={requestsLoading || requestsError ? "..." : outgoing}
              detail="Started by you"
            />
            <Stat
              label="Pending requests"
              value={requestsLoading || requestsError ? "..." : pending}
              detail="Awaiting a response"
            />
            <Stat
              label="Accepted requests"
              value={requestsLoading || requestsError ? "..." : accepted}
              detail="Active relationships"
            />
          </section>
          <section className="mt-8 rounded-2xl border border-border/70 bg-surface/25 p-4 sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex gap-1 overflow-x-auto">
                {["All Requests", "Received", "Sent", "Accepted", "Declined"].map((item) => (
                  <button
                    key={item}
                    onClick={() => setTab(item)}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-[11px] font-bold ${tab === item ? "bg-cyan text-background" : "text-muted-foreground hover:bg-cyan/8 hover:text-foreground"}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="h-9 rounded-lg border border-border bg-background/45 px-3 text-xs outline-none"
              >
                <option>Newest First</option>
                <option>Oldest First</option>
              </select>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <div className="relative sm:col-span-2 lg:col-span-3 xl:col-span-2">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={14}
                />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name, ID or skill..."
                  className="h-10 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
                />
              </div>
              <Select value={category} onChange={setCategory} options={categories} />
              <Select value={skill} onChange={setSkill} options={skills} />
              <Select value={college} onChange={setCollege} options={colleges} />
              <Select
                value={status}
                onChange={setStatus}
                options={["All statuses", "Pending", "Accepted", "Declined", "Cancelled"]}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Filter size={13} className="text-cyan" /> {visible.length} requests shown
              </span>
              <div className="flex gap-3">
                <button onClick={clearFilters} className="font-bold text-cyan hover:underline">
                  Clear Filters
                </button>
                <span className="hidden sm:inline">Filters update automatically</span>
              </div>
            </div>
          </section>
          <section className="mt-5 grid gap-4 md:grid-cols-2">
            {requestsLoading ? (
              <div
                className="col-span-full rounded-xl border border-border p-10 text-center text-sm text-muted-foreground"
                role="status"
              >
                Loading requests...
              </div>
            ) : requestsError ? null : visible.length ? (
              visible.map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  onProfile={() => setProfile(request)}
                  onAccept={() => setConfirm({ request, action: "accept" })}
                  onDecline={() => setConfirm({ request, action: "decline" })}
                  onCancel={() => setConfirm({ request, action: "cancel" })}
                  onMessage={() => goTo("/chats")}
                  onSchedule={() => goTo("/skill-exchange")}
                />
              ))
            ) : (
              <div className="col-span-full rounded-xl border border-dashed border-border p-12 text-center">
                <UsersRound className="mx-auto text-cyan/70" size={30} />
                <h2 className="mt-3 font-display text-lg font-semibold">
                  {tab === "Received"
                    ? "No incoming requests yet."
                    : tab === "Sent"
                      ? "You haven't sent any connection requests yet."
                      : tab === "Accepted"
                        ? "No accepted connections yet."
                        : tab === "Declined"
                          ? "Declined request history is not available yet."
                          : "No requests found."}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-muted-foreground">
                  Discover students who share your interests and start a meaningful learning
                  relationship.
                </p>
                <Button className="mt-5" onClick={() => goTo("/skill-room")}>
                  <UsersRound size={15} /> Discover Students
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>
      {profile ? (
        <ProfileModal
          request={profile}
          onClose={() => setProfile(null)}
          onAccept={() => setConfirm({ request: profile, action: "accept" })}
          onDecline={() => setConfirm({ request: profile, action: "decline" })}
          onMessage={() => goTo("/chats")}
          onSchedule={() => goTo("/skill-exchange")}
        />
      ) : null}
      {confirm ? (
        <Modal
          title={`${confirm.action === "accept" ? "Accept" : confirm.action === "decline" ? "Decline" : "Cancel"} request?`}
          onClose={() => setConfirm(null)}
        >
          <div className="rounded-xl border border-cyan/20 bg-cyan/5 p-4">
            <p className="text-sm font-semibold">
              {confirm.action === "accept"
                ? `Connect with ${confirm.request.student.name}?`
                : `${confirm.action === "decline" ? "Decline" : "Cancel"} this request from ${confirm.request.student.name}?`}
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {confirm.action === "accept"
                ? "Accepting establishes a SkillVia connection and enables Chats, Skill Exchange and Practice Tasks."
                : confirm.action === "decline"
                  ? "This request will be marked declined and will not create a connection."
                  : "The pending request will be removed from your active requests."}
            </p>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant={confirm.action === "decline" ? "destructive" : "default"}
              onClick={actionRequest}
              disabled={requestMutation.isPending}
            >
              {confirm.action === "accept" ? (
                <>
                  <Check size={15} /> Accept Request
                </>
              ) : confirm.action === "decline" ? (
                "Decline Request"
              ) : (
                <>
                  <Trash2 size={15} /> Cancel Request
                </>
              )}
            </Button>
          </div>
          {requestMutation.isError ? (
            <p className="mt-3 text-xs text-magenta" role="alert">
              {requestMutation.error.message}
            </p>
          ) : null}
        </Modal>
      ) : null}
      {notice ? (
        <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs shadow-xl">
          <CheckCircle2 size={15} className="text-cyan" /> {notice}
          <button onClick={() => setNotice("")} className="ml-2 text-muted-foreground">
            <X size={13} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-10 w-full rounded-lg border border-border bg-background/45 px-3 text-xs outline-none focus:border-cyan/50"
    >
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
function Stat({ label, value, detail }: { label: string; value: number | string; detail: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-[10px] text-cyan">{detail}</p>
    </div>
  );
}
