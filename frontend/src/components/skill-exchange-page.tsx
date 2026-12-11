import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  ExternalLink,
  Link2,
  Menu,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sidebar } from "@/components/home-dashboard";
import { PaginationControls } from "@/components/pagination-controls";
import {
  exchangeDurations,
  exchangePlatforms,
  type ExchangeSession,
  type ExchangeType,
  type SessionStatus,
} from "@/data/skill-exchange-data";
import { useAuth } from "@/lib/auth-context";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import {
  connectionQueryKeys,
  getAcceptedConnectionsPage,
  connectionTone,
  type ConnectionDto,
} from "@/lib/connection-api";
import { apiRequest } from "@/lib/api";
import type { UserSkillDto } from "@/lib/profile-api";
import {
  addSessionTopic,
  cancelExchangeSession,
  completeExchangeSession,
  createExchangeSession,
  deleteSessionTopic,
  exchangeActivityQueryKey,
  exchangeSessionQueryKey,
  exchangeUserSkillsQueryKey,
  getExchangeSessions,
  getExchangeSessionsPage,
  getSessionTopics,
  type ExchangeSessionDto,
  updateExchangeSession,
  updateSessionTopic,
} from "@/lib/skill-exchange-api";

const tabs = [
  "All Sessions",
  "Learning",
  "Teaching",
  "Upcoming",
  "Completed",
  "Cancelled",
] as const;
const avatarTones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;
const statusClasses: Record<SessionStatus, string> = {
  Scheduled: "bg-cyan/10 text-cyan",
  Confirmed: "bg-violet/15 text-[#c7baff]",
  "In Progress": "bg-magenta/10 text-magenta",
  Completed: "bg-cyan/10 text-cyan",
  Cancelled: "bg-border/70 text-muted-foreground",
  Rescheduled: "bg-[#f6ca74]/10 text-[#f6ca74]",
};
type ScheduleForm = {
  peerId: string;
  type: ExchangeType;
  skillId: string;
  title: string;
  description: string;
  topics: string;
  date: string;
  time: string;
  duration: string;
  platform: string;
  meetingLink: string;
};
const blankForm: ScheduleForm = {
  peerId: "",
  type: "Learning",
  skillId: "",
  title: "",
  description: "",
  topics: "",
  date: "",
  time: "",
  duration: "45 minutes",
  platform: "Google Meet",
  meetingLink: "",
};
type Peer = {
  id: number;
  name: string;
  code: string;
  initials: string;
  tone: keyof typeof avatarTones;
  profileImageUrl: string | null;
};
type SkillOption = { id: number; name: string; type: "LEARN" | "TEACH" };

function peerFromConnection(connection: ConnectionDto, userId: number): Peer {
  const peer = connection.sender.userId === userId ? connection.receiver : connection.sender;
  return {
    id: peer.userId,
    name: peer.fullName,
    code: peer.userCode,
    initials: peer.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
    tone: connectionTone(peer.userId),
    profileImageUrl: peer.profileImageUrl,
  };
}

type SessionView = ExchangeSession & {
  skillId: number;
  peerUserId: number;
  peerCode: string;
  organizerId: number;
  organizerName: string;
  participantName: string;
  contactInformation: string;
};
function toSessionView(dto: ExchangeSessionDto, userId: number): SessionView {
  const peer = dto.organizer.userId === userId ? dto.participant : dto.organizer;
  const status: Record<ExchangeSessionDto["status"], SessionStatus> = {
    SCHEDULED: "Scheduled",
    CONFIRMED: "Confirmed",
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    RESCHEDULED: "Rescheduled",
  };
  return {
    id: String(dto.sessionId),
    title: dto.title,
    skill: dto.skill.skillName,
    description: dto.description ?? "",
    topics: [],
    type: dto.exchangeType === "LEARNING" ? "Learning" : "Teaching",
    status: status[dto.status],
    date: dto.scheduledDate,
    time: dto.startTime.slice(0, 5),
    duration: `${dto.durationMinutes} minutes`,
    platform: dto.meetingPlatform ?? "",
    meetingLink: dto.meetingLink ?? dto.contactInformation ?? "",
    peerId: String(peer.userId),
    peerName: peer.fullName,
    peerInitials: peer.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
    peerTone: connectionTone(peer.userId),
    peerProfileImageUrl: peer.profileImageUrl,
    organizer: dto.organizer.userId === userId ? "self" : "peer",
    createdAt: dto.createdAt,
    skillId: dto.skill.skillId,
    peerUserId: peer.userId,
    peerCode: peer.userCode,
    organizerId: dto.organizer.userId,
    organizerName: dto.organizer.fullName,
    participantName: dto.participant.fullName,
    contactInformation: dto.contactInformation ?? "",
  };
}

function Avatar({ session, large = false }: { session: ExchangeSession; large?: boolean }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${avatarTones[session.peerTone]} ${large ? "h-16 w-16 text-xl" : "h-10 w-10 text-xs"}`}
    >
      {session.peerInitials}
      {session.peerProfileImageUrl ? (
        <img
          src={session.peerProfileImageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
    </span>
  );
}
function StatusBadge({ status }: { status: SessionStatus }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${statusClasses[status]}`}
    >
      {status}
    </span>
  );
}
function canComplete(session: ExchangeSession) {
  const eligible = ["Scheduled", "Confirmed", "In Progress"].includes(session.status);
  const end =
    new Date(`${session.date}T${session.time}`).getTime() +
    Number.parseInt(session.duration, 10) * 60_000;
  return eligible && Number.isFinite(end) && end <= Date.now();
}

function SessionCard({
  session,
  onDetails,
  onEdit,
  onCancel,
  onComplete,
  onCopy,
  isOrganizer,
  busy,
}: {
  session: SessionView;
  onDetails: () => void;
  onEdit: () => void;
  onCancel: () => void;
  onComplete: () => void;
  onCopy: () => void;
  isOrganizer: boolean;
  busy: boolean;
}) {
  const terminal = session.status === "Completed" || session.status === "Cancelled";
  return (
    <article className="group flex min-h-[330px] flex-col rounded-xl border border-border bg-surface/60 p-5 shadow-[0_16px_42px_color-mix(in_oklab,var(--background)_30%,transparent)] transition-all hover:-translate-y-1 hover:border-cyan/35 hover:bg-surface-strong/70">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={session.status} />
            <span className="rounded-full bg-background/40 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
              {session.type}
            </span>
          </div>
          <h3 className="mt-3 font-display text-lg font-semibold">{session.title}</h3>
          <p className="mt-1 text-[11px] text-cyan">{session.skill}</p>
        </div>
        <span className="rounded-md border border-border/70 px-2 py-1 text-[9px] font-bold text-muted-foreground">
          #{session.id}
        </span>
      </div>
      <p className="mt-4 line-clamp-2 text-[11px] leading-5 text-muted-foreground">
        {session.description}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={13} className="text-cyan" /> {session.date}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock3 size={13} className="text-cyan" /> {session.time} · {session.duration}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-4">
        <Avatar session={session} />
        <div className="min-w-0">
          <strong className="block truncate text-xs">{session.peerName}</strong>
          <span className="text-[10px] text-muted-foreground">{session.peerCode}</span>
        </div>
        <span className="ml-auto text-right text-[10px] text-muted-foreground">
          {session.platform || "Platform not set"}
        </span>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <button
          type="button"
          onClick={onDetails}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-[10px] font-bold text-muted-foreground hover:border-cyan/45 hover:text-cyan"
        >
          View Details <ChevronRight size={13} />
        </button>
        {session.meetingLink && !terminal ? (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-[10px] font-bold text-muted-foreground hover:border-cyan/45 hover:text-cyan"
          >
            <Copy size={13} /> Copy details
          </button>
        ) : null}
        {!terminal && isOrganizer ? (
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            className="grid h-8 w-8 place-items-center rounded-md border border-border text-muted-foreground hover:border-cyan/45 hover:text-cyan"
            aria-label="Edit session"
          >
            <Pencil size={13} />
          </button>
        ) : null}
        {!terminal ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="grid h-8 w-8 place-items-center rounded-md border border-border text-muted-foreground hover:border-magenta/45 hover:text-magenta"
            aria-label="Cancel session"
          >
            <Trash2 size={13} />
          </button>
        ) : null}
        {canComplete(session) ? (
          <button
            type="button"
            onClick={onComplete}
            disabled={busy}
            className="ml-auto text-[10px] font-extrabold text-cyan hover:text-foreground"
          >
            Mark complete
          </button>
        ) : null}
      </div>
    </article>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none placeholder:text-muted-foreground/55 focus:border-cyan"
      />
    </label>
  );
}
function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none focus:border-cyan"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ScheduleModal({
  form,
  setForm,
  step,
  setStep,
  editingSession,
  peers,
  skills,
  peersLoading,
  skillsLoading,
  peersError,
  skillsError,
  busy,
  submitError,
  onClose,
  onConfirm,
}: {
  form: ScheduleForm;
  setForm: (form: ScheduleForm) => void;
  step: number;
  setStep: (step: number) => void;
  editingSession: SessionView | null;
  peers: Peer[];
  skills: SkillOption[];
  peersLoading: boolean;
  skillsLoading: boolean;
  peersError: boolean;
  skillsError: boolean;
  busy: boolean;
  submitError: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [peerSearch, setPeerSearch] = useState("");
  const [error, setError] = useState("");
  const peer =
    peers.find((item) => String(item.id) === form.peerId) ??
    (editingSession
      ? {
          id: editingSession.peerUserId,
          name: editingSession.peerName,
          code: editingSession.peerCode,
          initials: editingSession.peerInitials,
          tone: editingSession.peerTone,
        }
      : undefined);
  const visibleSkills = skills.filter(
    (skill) => skill.type === (form.type === "Learning" ? "LEARN" : "TEACH"),
  );
  const update = (key: keyof ScheduleForm, value: string) => {
    setForm({ ...form, [key]: value });
    setError("");
  };
  const next = () => {
    if (step === 1 && !form.peerId) return setError("Choose an accepted connection to continue.");
    if (step === 2 && (!form.skillId || !form.title.trim()))
      return setError("Choose a skill and add a session title.");
    if (step === 3) {
      if (!form.date || !form.time) return setError("Choose a date and start time.");
      if (new Date(`${form.date}T${form.time}`).getTime() <= Date.now())
        return setError("Choose a future date and time.");
    }
    if (step === 4 && form.platform !== "WhatsApp" && form.meetingLink.trim()) {
      try {
        const url = new URL(form.meetingLink);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        return setError("Enter a valid http:// or https:// meeting link.");
      }
    }
    setStep(Math.min(5, step + 1));
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-md">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan/25 bg-surface-strong p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="eyebrow">
              <span /> {editingSession ? "Update exchange" : "New exchange"}
            </span>
            <h2 className="mt-2 font-display text-2xl font-semibold">
              {editingSession ? "Edit skill session" : "Schedule a new session"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-muted-foreground hover:bg-cyan/10 hover:text-cyan"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-6 flex items-center gap-1">
          {["Peer", "Exchange", "Schedule", "Meeting", "Confirm"].map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-1">
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${step > index + 1 ? "bg-cyan text-background" : step === index + 1 ? "border border-cyan bg-cyan/10 text-cyan" : "border border-border text-muted-foreground"}`}
              >
                {step > index + 1 ? <Check size={13} /> : index + 1}
              </span>
              <span className="hidden text-[9px] font-bold text-muted-foreground sm:block">
                {label}
              </span>
              {index < 4 ? <span className="h-px flex-1 bg-border" /> : null}
            </div>
          ))}
        </div>
        <div className="mt-7 min-h-[285px]">
          {step === 1 ? (
            <div>
              <p className="text-sm text-muted-foreground">
                Choose from your accepted connections only.
              </p>
              {editingSession ? (
                <div className="mt-4 rounded-lg border border-cyan/40 bg-cyan/10 p-3 text-xs">
                  <strong>{peer?.name}</strong>
                  <span className="ml-2 text-muted-foreground">
                    {peer?.code} · participant cannot be changed
                  </span>
                </div>
              ) : peersLoading ? (
                <p className="mt-4 text-xs text-muted-foreground">Loading accepted connections…</p>
              ) : peersError ? (
                <p className="mt-4 text-xs text-destructive">Connections could not be loaded.</p>
              ) : peers.length === 0 ? (
                <p className="mt-4 rounded-lg border border-dashed border-border p-5 text-xs text-muted-foreground">
                  You need an accepted connection before scheduling a session.{" "}
                  <Link to="/connections" className="text-cyan">
                    View connections
                  </Link>
                </p>
              ) : (
                <>
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-background/30 px-3 py-2">
                    <Search size={15} className="text-muted-foreground" />
                    <input
                      value={peerSearch}
                      onChange={(event) => setPeerSearch(event.target.value)}
                      placeholder="Search connected students"
                      className="flex-1 bg-transparent text-xs outline-none"
                    />
                  </div>
                  <div className="mt-3 grid max-h-60 gap-2 overflow-y-auto">
                    {peers
                      .filter((item) =>
                        `${item.name} ${item.code}`
                          .toLowerCase()
                          .includes(peerSearch.toLowerCase()),
                      )
                      .map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => update("peerId", String(item.id))}
                          className={`flex items-center gap-3 rounded-lg border p-3 text-left ${form.peerId === String(item.id) ? "border-cyan/50 bg-cyan/10" : "border-border bg-background/20 hover:border-cyan/30"}`}
                        >
                          <span
                            className={`grid h-9 w-9 place-items-center rounded-full border text-xs font-bold ${avatarTones[item.tone]}`}
                          >
                            {item.initials}
                          </span>
                          <span className="flex-1">
                            <strong className="block text-xs">{item.name}</strong>
                            <span className="text-[10px] text-muted-foreground">{item.code}</span>
                          </span>
                          {form.peerId === String(item.id) ? (
                            <Check size={16} className="text-cyan" />
                          ) : null}
                        </button>
                      ))}
                  </div>
                </>
              )}
            </div>
          ) : null}
          {step === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                  Exchange type
                </span>
                <div className="mt-2 flex gap-2">
                  {(["Learning", "Teaching"] as const).map((type) => (
                    <button
                      type="button"
                      key={type}
                      onClick={() => {
                        setForm({ ...form, type, skillId: "" });
                        setError("");
                      }}
                      className={`rounded-md border px-4 py-2 text-xs font-bold ${form.type === type ? "border-cyan/50 bg-cyan/10 text-cyan" : "border-border text-muted-foreground"}`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
              {skillsLoading ? (
                <p className="text-xs text-muted-foreground">Loading your skills…</p>
              ) : skillsError ? (
                <p className="text-xs text-destructive">Your skills could not be loaded.</p>
              ) : (
                <SelectField
                  label="Your skill"
                  value={form.skillId}
                  onChange={(value) => update("skillId", value)}
                  placeholder={visibleSkills.length ? "Choose a skill" : "No matching skills"}
                  options={visibleSkills.map((skill) => ({
                    value: String(skill.id),
                    label: skill.name,
                  }))}
                />
              )}
              <Field
                label="Session title"
                value={form.title}
                onChange={(value) => update("title", value)}
                placeholder="Add a session title"
              />
              <label className="sm:col-span-2">
                <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                  Description
                </span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) => update("description", event.target.value)}
                  placeholder="What would you like to cover?"
                  className="mt-2 w-full resize-y rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none focus:border-cyan"
                />
              </label>
              <Field
                label="Topics (comma separated)"
                value={form.topics}
                onChange={(value) => update("topics", value)}
                placeholder="Add topics or modules"
              />
            </div>
          ) : null}
          {step === 3 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Date"
                type="date"
                value={form.date}
                onChange={(value) => update("date", value)}
              />
              <Field
                label="Start time"
                type="time"
                value={form.time}
                onChange={(value) => update("time", value)}
              />
              <SelectField
                label="Duration"
                value={form.duration}
                onChange={(value) => update("duration", value)}
                placeholder="Choose duration"
                options={exchangeDurations.map((duration) => ({
                  value: duration,
                  label: duration,
                }))}
              />
              <SelectField
                label="Meeting platform"
                value={form.platform}
                onChange={(value) => update("platform", value)}
                placeholder="Choose a platform"
                options={exchangePlatforms.map((platform) => ({
                  value: platform,
                  label: platform,
                }))}
              />
            </div>
          ) : null}
          {step === 4 ? (
            <div className="grid gap-4">
              <div className="rounded-lg border border-cyan/20 bg-cyan/[.04] p-4 text-xs leading-6 text-muted-foreground">
                Add the real meeting link or contact details for the selected platform.
              </div>
              <Field
                label={form.platform === "WhatsApp" ? "Contact information" : "Meeting link"}
                value={form.meetingLink}
                onChange={(value) => update("meetingLink", value)}
                placeholder={form.platform === "WhatsApp" ? "Contact information" : "https://…"}
              />
            </div>
          ) : null}
          {step === 5 ? (
            <div>
              <p className="text-sm text-muted-foreground">
                Review the exchange before confirming.
              </p>
              <div className="mt-4 rounded-xl border border-border bg-background/25 p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-cyan/10 text-cyan">
                    <CalendarDays size={18} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{form.title || "Untitled session"}</h3>
                    <p className="text-[10px] text-muted-foreground">
                      {form.type} ·{" "}
                      {visibleSkills.find((skill) => String(skill.id) === form.skillId)?.name ??
                        editingSession?.skill}{" "}
                      · with {peer?.name}
                    </p>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
                  <span>
                    <CalendarDays size={14} className="mr-2 inline text-cyan" />
                    {form.date || "Date not set"}
                  </span>
                  <span>
                    <Clock3 size={14} className="mr-2 inline text-cyan" />
                    {form.time || "Time not set"} · {form.duration}
                  </span>
                  <span>
                    <Link2 size={14} className="mr-2 inline text-cyan" />
                    {form.platform}
                  </span>
                  <span>Topics: {form.topics || "None added"}</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        {error || submitError ? (
          <p
            role="alert"
            className="rounded-md bg-magenta/10 px-3 py-2 text-xs font-bold text-magenta"
          >
            {error || submitError}
          </p>
        ) : null}
        <div className="mt-6 flex justify-between gap-3">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep(step - 1) : onClose())}
            className="action-link action-secondary h-10 text-xs"
          >
            {step > 1 ? (
              <>
                <ArrowLeft size={14} /> Back
              </>
            ) : (
              "Cancel"
            )}
          </button>
          {step < 5 ? (
            <Button
              className="h-10 text-xs"
              disabled={
                busy ||
                (step === 1 &&
                  (peersLoading || peersError || (!editingSession && peers.length === 0))) ||
                (step === 2 && (skillsLoading || skillsError || visibleSkills.length === 0))
              }
              onClick={next}
            >
              Continue <ArrowRight size={14} />
            </Button>
          ) : (
            <Button
              className="h-10 text-xs"
              disabled={busy || skillsLoading || skillsError || (!editingSession && peersError)}
              onClick={onConfirm}
            >
              {busy ? (
                "Saving…"
              ) : (
                <>
                  <Check size={14} /> {editingSession ? "Save Changes" : "Confirm & Schedule"}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailsModal({
  session,
  onClose,
  onEdit,
  onCancel,
  onComplete,
  onCopy,
  isOrganizer,
  busy,
  actionError,
}: {
  session: SessionView;
  onClose: () => void;
  onEdit: () => void;
  onCancel: () => void;
  onComplete: () => void;
  onCopy: () => void;
  isOrganizer: boolean;
  busy: boolean;
  actionError: string;
}) {
  const topicsQuery = useQuery({
    queryKey: [...exchangeSessionQueryKey, session.id, "topics"],
    queryFn: () => getSessionTopics(Number(session.id)),
  });
  const terminal = session.status === "Completed" || session.status === "Cancelled";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-md">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan/25 bg-surface-strong p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between">
          <div>
            <span className="eyebrow">
              <span /> Session details
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold">{session.title}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge status={session.status} />
              <span className="rounded-full bg-background/50 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                {session.type}
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-cyan">
            <X size={18} />
          </button>
        </div>
        <p className="mt-6 text-sm leading-7 text-muted-foreground">
          {session.description || "No description provided."}
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/70 p-4">
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-cyan">
              Exchange information
            </span>
            <p className="mt-2 text-xs leading-6">
              {session.skill}
              <br />
              {topicsQuery.isLoading
                ? "Loading topics…"
                : topicsQuery.isError
                  ? "Topics could not be loaded."
                  : topicsQuery.data?.length
                    ? topicsQuery.data.map((topic) => topic.topicName).join(" · ")
                    : "No topics added."}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 p-4">
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-cyan">
              When
            </span>
            <p className="mt-2 text-xs leading-6">
              {session.date} at {session.time}
              <br />
              {session.duration} · Created {new Date(session.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3 rounded-lg border border-border/70 p-4">
          <Avatar session={session} />
          <div>
            <strong className="block text-xs">{session.peerName}</strong>
            <span className="text-[10px] text-muted-foreground">{session.peerCode}</span>
          </div>
          <span className="ml-auto text-xs text-muted-foreground">
            {session.platform || "Platform not set"}
          </span>
        </div>
        <div className="mt-5 rounded-lg border border-cyan/20 bg-cyan/[.04] p-4">
          <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-cyan">
            Meeting details
          </span>
          <p className="mt-2 break-all text-xs text-muted-foreground">
            {session.meetingLink || "No meeting details added."}
          </p>
          {session.meetingLink ? (
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={onCopy} className="text-xs font-bold text-cyan">
                <Copy size={13} className="mr-1 inline" />
                Copy details
              </button>
              {session.meetingLink.startsWith("http") ? (
                <a
                  href={session.meetingLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-cyan"
                >
                  <ExternalLink size={13} className="mr-1 inline" />
                  Open platform
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="mt-7 flex flex-wrap justify-end gap-2">
          {!terminal ? (
            <>
              {isOrganizer ? (
                <button
                  type="button"
                  onClick={onEdit}
                  disabled={busy}
                  className="action-link action-secondary h-10 text-xs"
                >
                  <Pencil size={14} /> Edit
                </button>
              ) : null}
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="action-link action-secondary h-10 text-xs text-magenta"
              >
                <Trash2 size={14} /> Cancel
              </button>
              {canComplete(session) ? (
                <Button className="h-10 text-xs" disabled={busy} onClick={onComplete}>
                  Mark Completed
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
        {actionError ? (
          <p
            role="alert"
            className="mt-4 rounded-md bg-magenta/10 px-3 py-2 text-xs font-bold text-magenta"
          >
            {actionError}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SkillExchangePage() {
  const { user, isRestoring } = useAuth();
  const enabled = Boolean(user) && !isRestoring;
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState<(typeof tabs)[number]>("All Sessions");
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query);
  const [page, setPage] = useState(0);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<ScheduleForm>(blankForm);
  const [editing, setEditing] = useState<SessionView | null>(null);
  const [details, setDetails] = useState<SessionView | null>(null);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const period =
    tab === "Upcoming"
      ? "upcoming"
      : tab === "Completed" || tab === "Cancelled"
        ? "past"
        : undefined;
  const statusFilter =
    tab === "Completed" ? "COMPLETED" : tab === "Cancelled" ? "CANCELLED" : undefined;
  const exchangeTypeFilter =
    tab === "Learning" ? "LEARNING" : tab === "Teaching" ? "TEACHING" : undefined;
  const sessionsQuery = useQuery({
    queryKey: [...exchangeSessionQueryKey, "list", page, tab, search],
    queryFn: ({ signal }) =>
      getExchangeSessionsPage(
        period,
        {
          page,
          size: DEFAULT_PAGE_SIZE,
          search,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(exchangeTypeFilter ? { exchangeType: exchangeTypeFilter } : {}),
        },
        signal,
      ),
    enabled,
  });
  const pastQuery = useQuery({
    queryKey: [...exchangeSessionQueryKey, "past-preview"],
    queryFn: ({ signal }) => getExchangeSessionsPage("past", { page: 0, size: 5 }, signal),
    enabled,
  });
  const summaryQueries = useQueries({
    queries: [
      {
        queryKey: [...exchangeSessionQueryKey, "summary", "all"],
        queryFn: ({ signal }) => getExchangeSessionsPage(undefined, { page: 0, size: 1 }, signal),
        enabled,
      },
      {
        queryKey: [...exchangeSessionQueryKey, "summary", "upcoming"],
        queryFn: ({ signal }) => getExchangeSessionsPage("upcoming", { page: 0, size: 1 }, signal),
        enabled,
      },
      {
        queryKey: [...exchangeSessionQueryKey, "summary", "completed"],
        queryFn: ({ signal }) =>
          getExchangeSessionsPage(undefined, { page: 0, size: 1, status: "COMPLETED" }, signal),
        enabled,
      },
      {
        queryKey: [...exchangeSessionQueryKey, "summary", "cancelled"],
        queryFn: ({ signal }) =>
          getExchangeSessionsPage(undefined, { page: 0, size: 1, status: "CANCELLED" }, signal),
        enabled,
      },
    ],
  });
  const connectionsQuery = useQuery({
    queryKey: connectionQueryKeys.accepted,
    queryFn: ({ signal }) =>
      getAcceptedConnectionsPage({ page: 0, size: 100, status: "ACCEPTED" }, signal),
    enabled,
  });
  const skillsQuery = useQuery({
    queryKey: exchangeUserSkillsQueryKey,
    queryFn: ({ signal }) => apiRequest<UserSkillDto[]>("/user-skills/me", { signal }),
    enabled,
  });
  const sessions = useMemo(
    () =>
      (sessionsQuery.data?.content ?? []).map((session) =>
        toSessionView(session, user?.userId ?? -1),
      ),
    [sessionsQuery.data?.content, user?.userId],
  );
  const peers = useMemo(
    () =>
      (connectionsQuery.data?.content ?? [])
        .filter((connection) => connection.status === "ACCEPTED")
        .map((connection) => peerFromConnection(connection, user?.userId ?? -1)),
    [connectionsQuery.data?.content, user?.userId],
  );
  const skills = useMemo(
    () =>
      (skillsQuery.data ?? []).map((skill) => ({
        id: skill.skillId,
        name: skill.skillName,
        type: skill.skillType,
      })),
    [skillsQuery.data],
  );
  const filtered = useMemo(
    () =>
      sessions.filter((session) => {
        const matchesTab =
          tab === "All Sessions" ||
          tab === session.type ||
          (tab === "Upcoming" &&
            ["Scheduled", "Confirmed", "In Progress", "Rescheduled"].includes(session.status)) ||
          tab === session.status;
        return (
          matchesTab &&
          `${session.title} ${session.skill} ${session.peerName} ${session.peerCode}`
            .toLowerCase()
            .includes(query.toLowerCase())
        );
      }),
    [query, sessions, tab],
  );
  const allSessionCount = summaryQueries[0]?.data?.totalElements ?? 0;
  const upcomingCount = summaryQueries[1]?.data?.totalElements ?? 0;
  const completedCount = summaryQueries[2]?.data?.totalElements ?? 0;
  const cancelledCount = summaryQueries[3]?.data?.totalElements ?? 0;
  const activeCount = Math.max(0, allSessionCount - completedCount - cancelledCount);
  const invalidateSessionData = async () => {
    setPage(0);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: exchangeSessionQueryKey }),
      queryClient.invalidateQueries({ queryKey: exchangeActivityQueryKey }),
      queryClient.invalidateQueries({ queryKey: ["profile-statistics", "completed-sessions"] }),
    ]);
  };
  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };
  const openSchedule = async (session?: SessionView) => {
    setActionError("");
    setEditing(session ?? null);
    if (session) {
      setBusy(true);
      try {
        const topics = await getSessionTopics(Number(session.id));
        setForm({
          peerId: session.peerId,
          type: session.type,
          skillId: String(session.skillId),
          title: session.title,
          description: session.description,
          topics: topics.map((topic) => topic.topicName).join(", "),
          date: session.date,
          time: session.time,
          duration: session.duration,
          platform: session.platform,
          meetingLink: session.meetingLink,
        });
      } catch (error) {
        setActionError(error instanceof Error ? error.message : "Could not load session topics.");
        return;
      } finally {
        setBusy(false);
      }
    } else {
      setForm(blankForm);
    }
    setStep(session ? 2 : 1);
    setScheduleOpen(true);
    setDetails(null);
  };
  const confirmSchedule = async () => {
    setActionError("");
    if (!form.skillId || !form.peerId || !form.title.trim() || !form.date || !form.time) {
      setActionError("Complete the required session details before saving.");
      return;
    }
    const selectedSkill =
      skills.find((skill) => String(skill.id) === form.skillId) ??
      (editing && editing.skillId === Number(form.skillId)
        ? {
            id: editing.skillId,
            name: editing.skill,
            type: form.type === "Learning" ? ("LEARN" as const) : ("TEACH" as const),
          }
        : undefined);
    if (!selectedSkill) {
      setActionError("Choose one of your registered skills.");
      return;
    }
    const topicNames = form.topics
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const topics = topicNames.map((topicName, index) => ({ topicName, displayOrder: index + 1 }));
    const requestBase = {
      skillId: selectedSkill.id,
      exchangeType: form.type === "Learning" ? ("LEARNING" as const) : ("TEACHING" as const),
      title: form.title.trim(),
      description: form.description.trim() || null,
      scheduledDate: form.date,
      startTime: `${form.time}:00`,
      durationMinutes: Number.parseInt(form.duration, 10),
      meetingPlatform: form.platform || null,
      meetingLink: form.platform === "WhatsApp" ? null : form.meetingLink.trim() || null,
      contactInformation: form.platform === "WhatsApp" ? form.meetingLink.trim() || null : null,
    };
    setBusy(true);
    try {
      if (editing) {
        await updateExchangeSession(Number(editing.id), requestBase);
        const existing = await getSessionTopics(Number(editing.id));
        for (let index = 0; index < Math.min(existing.length, topics.length); index++) {
          const oldTopic = existing[index];
          const nextTopic = topics[index];
          if (oldTopic && nextTopic && oldTopic.topicName !== nextTopic.topicName)
            await updateSessionTopic(Number(editing.id), oldTopic.topicId, nextTopic);
        }
        for (const topic of topics.slice(existing.length))
          await addSessionTopic(Number(editing.id), topic);
        for (const topic of existing.slice(topics.length))
          await deleteSessionTopic(Number(editing.id), topic.topicId);
        showNotice("Session updated.");
      } else {
        await createExchangeSession({ ...requestBase, participantId: Number(form.peerId), topics });
        showNotice("Session scheduled.");
      }
      setScheduleOpen(false);
      await invalidateSessionData();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The session could not be saved.");
      await invalidateSessionData();
    } finally {
      setBusy(false);
    }
  };
  const changeStatus = async (sessionId: number, action: "cancel" | "complete") => {
    setActionError("");
    setBusy(true);
    try {
      if (action === "cancel") await cancelExchangeSession(sessionId);
      else await completeExchangeSession(sessionId);
      setDetails(null);
      setCancelId(null);
      showNotice(action === "cancel" ? "Session cancelled." : "Session completed.");
      await invalidateSessionData();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The session could not be updated.");
      await invalidateSessionData();
    } finally {
      setBusy(false);
    }
  };
  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice("Could not copy meeting details.");
    }
  };
  const selectedCancel = sessions.find((session) => Number(session.id) === cancelId);
  const dataLoading = sessionsQuery.isLoading;
  const dataError = sessionsQuery.isError;

  return (
    <main className="dashboard-page min-h-screen bg-background text-foreground">
      <div className="dashboard-ambient" aria-hidden="true">
        <span />
        <span />
        <i />
        <i />
      </div>
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeLabel="Skill Exchange"
      />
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
              <h1 className="font-display text-xl font-semibold">Skill Exchange</h1>
            </div>
            <div className="ml-auto flex items-center gap-2 text-[10px] text-muted-foreground">
              <UsersRound size={15} className="text-cyan" />
              {dataLoading
                ? "Loading exchanges…"
                : dataError
                  ? "Exchange data unavailable"
                  : `${activeCount} active exchanges`}
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 sm:pt-10 xl:px-10">
          <section className="relative overflow-hidden rounded-2xl border border-cyan/20 bg-gradient-to-br from-violet/20 via-surface/70 to-magenta/10 p-6 shadow-[0_20px_60px_color-mix(in_oklab,var(--background)_40%,transparent)] sm:p-8">
            <div className="relative z-10 max-w-2xl">
              <span className="eyebrow">
                <span /> Your learning calendar
              </span>
              <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Teach, learn, grow together.
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                Turn accepted connections into meaningful learning experiences.
              </p>
              <Button className="mt-6 h-11 text-xs" onClick={() => void openSchedule()}>
                <Plus size={16} /> Schedule New Session
              </Button>
            </div>
            <div className="dashboard-welcome-art" aria-hidden="true">
              <div className="dashboard-art-core">
                <CalendarDays size={23} />
                <strong>
                  Shared
                  <br />
                  progress
                </strong>
              </div>
              <span />
              <span />
              <span />
              <span />
            </div>
          </section>
          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {[
              { label: "Total Sessions", value: sessions.length },
              { label: "Upcoming Sessions", value: upcomingCount },
              { label: "Completed Sessions", value: completedCount },
              { label: "Active Exchanges", value: activeCount },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl border border-border bg-surface/50 p-4">
                <strong className="font-display text-2xl">
                  {dataLoading ? "…" : dataError ? "—" : value}
                </strong>
                <span className="mt-1 block text-[10px] text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
          {connectionsQuery.isError || skillsQuery.isError ? (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
            >
              {connectionsQuery.isError ? "Accepted connections could not be loaded. " : ""}
              {skillsQuery.isError ? "Your skills could not be loaded." : ""}
            </p>
          ) : null}
          {actionError && !scheduleOpen ? (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
            >
              {actionError}
            </p>
          ) : null}
          <section className="mt-10">
            <div className="flex gap-2 overflow-x-auto border-b border-border pb-3">
              {tabs.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => {
                    setTab(item);
                    setPage(0);
                  }}
                  className={`whitespace-nowrap px-3 py-2 text-xs font-extrabold transition-colors ${tab === item ? "border-b-2 border-cyan text-cyan" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <span className="eyebrow">
                  <span /> Keep momentum
                </span>
                <h2 className="mt-2 font-display text-2xl font-semibold">{tab}</h2>
              </div>
              <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-border bg-surface/50 px-3 text-muted-foreground sm:w-72">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(0);
                  }}
                  placeholder="Search sessions..."
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                />
              </label>
            </div>
            {dataLoading ? (
              <p className="mt-5 rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
                Loading upcoming and past sessions…
              </p>
            ) : dataError ? (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-destructive/30 p-8 text-center text-sm text-destructive"
              >
                Sessions could not be loaded. Please refresh and try again.
              </div>
            ) : filtered.length ? (
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    isOrganizer={session.organizerId === user?.userId}
                    busy={busy}
                    onDetails={() => {
                      setActionError("");
                      setDetails(session);
                    }}
                    onEdit={() => void openSchedule(session)}
                    onCancel={() => setCancelId(Number(session.id))}
                    onComplete={() => void changeStatus(Number(session.id), "complete")}
                    onCopy={() => void copyLink(session.meetingLink)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-border p-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-cyan/10 text-cyan">
                  <CalendarDays size={21} />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold">
                  {query
                    ? "No matching sessions"
                    : tab === "All Sessions"
                      ? "No skill exchanges yet"
                      : `No ${tab.toLowerCase()} sessions`}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  {query
                    ? "Try another search."
                    : "Schedule a session with one of your accepted connections."}
                </p>
                {!query && peers.length ? (
                  <Button className="mt-5" onClick={() => void openSchedule()}>
                    <Plus size={15} /> Schedule a session
                  </Button>
                ) : (
                  <Link to="/connections" className="action-link action-primary mt-5">
                    View Connections <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}
            <PaginationControls
              result={sessionsQuery.data}
              onPageChange={setPage}
              className="mt-5"
            />
          </section>
          <section className="mt-10 rounded-xl border border-border bg-surface/45 p-5 sm:p-6">
            <div className="flex items-end justify-between">
              <div>
                <span className="eyebrow">
                  <span /> Your history
                </span>
                <h2 className="mt-2 font-display text-xl font-semibold">Past sessions</h2>
              </div>
              <span className="text-[10px] text-muted-foreground">
                {pastQuery.isLoading
                  ? "Loading…"
                  : pastQuery.isError
                    ? "Unavailable"
                    : `${pastQuery.data?.totalElements ?? 0} past sessions`}
              </span>
            </div>
            <div className="mt-5 grid gap-2">
              {pastQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">Loading past sessions…</p>
              ) : pastQuery.isError ? (
                <p role="alert" className="text-xs text-destructive">
                  Past sessions could not be loaded.
                </p>
              ) : (pastQuery.data?.content ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No past sessions.</p>
              ) : (
                (pastQuery.data?.content ?? []).map((dto) => {
                  const session = toSessionView(dto, user?.userId ?? -1);
                  return (
                    <button
                      type="button"
                      key={session.id}
                      onClick={() => setDetails(session)}
                      className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-background/20 p-3 text-left hover:border-cyan/30"
                    >
                      <span
                        className={`grid h-8 w-8 place-items-center rounded-full ${session.status === "Completed" ? "bg-cyan/10 text-cyan" : "bg-border text-muted-foreground"}`}
                      >
                        <Check size={14} />
                      </span>
                      <span className="min-w-[170px] flex-1">
                        <strong className="block text-xs">
                          {session.skill} · {session.peerName}
                        </strong>
                        <span className="text-[10px] text-muted-foreground">
                          {session.date} · {session.duration} · {session.type}
                        </span>
                      </span>
                      <StatusBadge status={session.status} />
                      <ChevronRight size={15} className="text-muted-foreground" />
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
      {scheduleOpen ? (
        <ScheduleModal
          form={form}
          setForm={setForm}
          step={step}
          setStep={setStep}
          editingSession={editing}
          peers={peers}
          skills={skills}
          peersLoading={connectionsQuery.isLoading}
          skillsLoading={skillsQuery.isLoading}
          peersError={connectionsQuery.isError}
          skillsError={skillsQuery.isError}
          busy={busy}
          submitError={actionError}
          onClose={() => {
            setScheduleOpen(false);
            setActionError("");
          }}
          onConfirm={() => void confirmSchedule()}
        />
      ) : null}
      {details ? (
        <DetailsModal
          session={details}
          isOrganizer={details.organizerId === user?.userId}
          busy={busy}
          actionError={actionError}
          onClose={() => setDetails(null)}
          onEdit={() => void openSchedule(details)}
          onCancel={() => setCancelId(Number(details.id))}
          onComplete={() => void changeStatus(Number(details.id), "complete")}
          onCopy={() => void copyLink(details.meetingLink)}
        />
      ) : null}
      {selectedCancel ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-magenta/30 bg-surface-strong p-6 shadow-2xl">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-magenta/10 text-magenta">
              <Trash2 size={18} />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold">Cancel this session?</h2>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              {selectedCancel.title} with {selectedCancel.peerName} will be cancelled.
            </p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setCancelId(null)}
                className="action-link action-secondary h-10 flex-1 text-xs"
              >
                Keep session
              </button>
              <Button
                className="h-10 flex-1 bg-magenta text-xs hover:bg-magenta/80"
                disabled={busy}
                onClick={() => void changeStatus(Number(selectedCancel.id), "cancel")}
              >
                {busy ? "Cancelling…" : "Cancel session"}
              </Button>
            </div>
            {actionError ? (
              <p role="alert" className="mt-3 text-xs font-bold text-magenta">
                {actionError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      {notice || copied ? (
        <div className="fixed bottom-5 right-5 z-[70] rounded-lg border border-cyan/30 bg-surface-strong px-4 py-3 text-xs font-bold shadow-2xl">
          {copied ? "Meeting details copied." : notice}
        </div>
      ) : null}
    </main>
  );
}
