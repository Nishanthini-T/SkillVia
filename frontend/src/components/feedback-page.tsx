import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileText,
  Menu,
  MessageSquareQuote,
  Plus,
  Search,
  Send,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PaginationControls } from "@/components/pagination-controls";
import { Sidebar } from "@/components/home-dashboard";
import type { FeedbackCategories, FeedbackRecord, FeedbackTone } from "@/data/feedback-data";
import {
  exchangeSessionQueryKey,
  getExchangeSessions,
  type ExchangeSessionDto,
} from "@/lib/skill-exchange-api";
import { useAuth } from "@/lib/auth-context";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import {
  feedbackQueryKeys,
  getFeedbackStatistics,
  getGivenFeedbackPage,
  getReceivedFeedbackPage,
  submitSessionFeedback,
  type FeedbackDto,
  type SubmitFeedbackRequest,
} from "@/lib/feedback-api";

type Category = keyof FeedbackCategories;
type CompletedFeedbackSession = {
  sessionId: number;
  peer: { userId: number; userCode: string; fullName: string; profileImageUrl: string | null };
  title: string;
  skillName: string;
  exchangeType: "LEARNING" | "TEACHING";
  scheduledDate: string;
};

const tones = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
} as const;

const categoryLabels: { key: Category; label: string }[] = [
  { key: "knowledge", label: "Knowledge of the skill" },
  { key: "communication", label: "Communication" },
  { key: "experience", label: "Learning / teaching experience" },
  { key: "punctuality", label: "Punctuality" },
  { key: "cooperation", label: "Cooperation and support" },
];

function nameInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function toneFor(userId: number): FeedbackTone {
  const options: FeedbackTone[] = ["cyan", "violet", "magenta", "amber"];
  return options[Math.abs(userId) % options.length] ?? "cyan";
}

function displayDate(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function mapSession(
  session: ExchangeSessionDto,
  currentUserId: number,
): CompletedFeedbackSession | null {
  if (session.status !== "COMPLETED") return null;
  let peer: CompletedFeedbackSession["peer"];
  if (session.organizer.userId === currentUserId) peer = session.participant;
  else if (session.participant.userId === currentUserId) peer = session.organizer;
  else return null;
  return {
    sessionId: session.sessionId,
    peer,
    title: session.title,
    skillName: session.skill.skillName,
    exchangeType: session.exchangeType,
    scheduledDate: session.scheduledDate,
  };
}

function mapFeedback(dto: FeedbackDto, sessions: ExchangeSessionDto[]): FeedbackRecord {
  const session = sessions.find((item) => item.sessionId === dto.sessionId);
  const toUser = (user: FeedbackDto["reviewer"]) => ({
    name: user.fullName,
    userId: user.userCode,
    initials: nameInitials(user.fullName),
    tone: toneFor(user.userId),
    profileImageUrl: user.profileImageUrl,
  });
  return {
    id: String(dto.feedbackId),
    sessionId: dto.sessionId,
    reviewer: toUser(dto.reviewer),
    recipient: toUser(dto.reviewee),
    skill: session?.skill.skillName ?? "Skill exchange",
    experience: session?.exchangeType === "TEACHING" ? "Teaching" : "Learning",
    session: session?.title ?? `Skill exchange ${dto.sessionId}`,
    sessionDate: session?.scheduledDate ?? dto.createdAt,
    submitted: displayDate(dto.createdAt),
    createdAt: dto.createdAt,
    written: dto.comments,
    overallRating: Number(dto.overallRating),
    categories: {
      knowledge: dto.knowledgeRating,
      communication: dto.communicationRating,
      experience: dto.experienceRating,
      punctuality: dto.punctualityRating,
      cooperation: dto.cooperationRating,
    },
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function Avatar({
  initials,
  tone,
  imageUrl,
  size = "md",
}: {
  initials: string;
  tone: FeedbackTone;
  imageUrl?: string | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "h-9 w-9 text-[10px]", md: "h-11 w-11 text-xs", lg: "h-16 w-16 text-base" };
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

function Stars({
  value,
  interactive = false,
  onChange,
}: {
  value: number;
  interactive?: boolean;
  onChange?: (value: number) => void;
}) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!interactive}
          onClick={() => onChange?.(star)}
          className={`${interactive ? "cursor-pointer hover:scale-110" : "cursor-default"} transition-transform`}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
        >
          <Star
            size={interactive ? 19 : 13}
            className={star <= value ? "fill-[#f6ca74] text-[#f6ca74]" : "text-muted-foreground/35"}
          />
        </button>
      ))}
    </span>
  );
}

function Average({ average, count }: { average: number | null; count: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="font-display text-2xl font-semibold">
        {average === null ? "—" : average.toFixed(1)}
      </span>
      {average !== null ? <Stars value={Math.round(average)} /> : null}
      <span className="text-[10px] text-muted-foreground">({count} reviews)</span>
    </div>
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
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-border/80 bg-popover shadow-2xl shadow-black/40 ${wide ? "max-w-2xl" : "max-w-lg"}`}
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

function SummaryCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: typeof Star;
  label: string;
  value: ReactNode;
  detail: string;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-surface/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-9 w-9 place-items-center rounded-lg ${tone}`}>
          <Icon size={17} />
        </span>
        <span className="text-[10px] text-muted-foreground">Your activity</span>
      </div>
      <p className="mt-4 font-display text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs font-semibold">{label}</p>
      <p className="mt-1 text-[10px] text-muted-foreground">{detail}</p>
    </div>
  );
}

function RatingBreakdown({
  counts,
  loading,
  error,
}: {
  counts: Record<number, number>;
  loading: boolean;
  error: boolean;
}) {
  const values = [5, 4, 3, 2, 1].map((rating) => counts[rating] ?? 0);
  const max = Math.max(...values, 1);
  return (
    <div className="rounded-xl border border-border/70 bg-surface/60 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">
            <span /> Snapshot
          </p>
          <h2 className="mt-2 font-display text-lg font-semibold">Rating distribution</h2>
        </div>
        <Star className="fill-[#f6ca74] text-[#f6ca74]" size={19} />
      </div>
      {loading || error ? (
        <p className="mt-5 text-xs text-muted-foreground">
          {loading ? "Loading ratings…" : "Rating distribution is unavailable."}
        </p>
      ) : (
        <div className="mt-5 grid gap-2">
          {[5, 4, 3, 2, 1].map((rating, index) => (
            <div key={rating} className="flex items-center gap-3 text-[10px]">
              <span className="w-3 text-right font-bold">{rating}</span>
              <Star size={11} className="fill-[#f6ca74] text-[#f6ca74]" />
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-background/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan to-violet"
                  style={{ width: `${((values[index] ?? 0) / max) * 100}%` }}
                />
              </div>
              <span className="w-4 text-right text-muted-foreground">{values[index] ?? 0}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryRatings({ categories }: { categories: FeedbackCategories }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {categoryLabels.map(({ key, label }) => (
        <div
          key={key}
          className="flex items-center justify-between gap-3 rounded-lg bg-background/25 px-3 py-2"
        >
          <span className="text-[10px] text-muted-foreground">{label}</span>
          <div className="flex items-center gap-2">
            <Stars value={categories[key]} />
            <span className="w-5 text-right text-[10px] font-bold">{categories[key]}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function FeedbackCard({ item, onOpen }: { item: FeedbackRecord; onOpen: () => void }) {
  return (
    <article className="rounded-xl border border-border/70 bg-surface/55 p-5 transition-colors hover:border-cyan/30">
      <div className="flex items-start gap-3">
        <Avatar
          initials={item.reviewer.initials}
          tone={item.reviewer.tone}
          imageUrl={item.reviewer.profileImageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold">{item.reviewer.name}</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">{item.reviewer.userId}</p>
            </div>
            <span className="text-[10px] text-muted-foreground">{item.submitted}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Stars value={Math.round(item.overallRating)} />
            <span className="text-xs font-bold">{item.overallRating.toFixed(1)}</span>
            <span className="rounded-full border border-violet/25 bg-violet/8 px-2 py-1 text-[9px] text-[#c7baff]">
              {item.skill}
            </span>
            <span className="text-[9px] text-muted-foreground">{item.experience}</span>
          </div>
        </div>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        {item.written ? `“${item.written}”` : "No comments were added."}
      </p>
      <div className="mt-4">
        <CategoryRatings categories={item.categories} />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
        <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <BookOpen size={13} className="text-cyan" /> {item.session} ·{" "}
          {displayDate(item.sessionDate)}
        </span>
        <Button variant="ghost" size="sm" onClick={onOpen}>
          View details <ChevronRight size={14} />
        </Button>
      </div>
    </article>
  );
}

function GivenCard({ item, onOpen }: { item: FeedbackRecord; onOpen: () => void }) {
  return (
    <article className="rounded-xl border border-border/70 bg-surface/55 p-5 transition-colors hover:border-cyan/30">
      <div className="flex items-center gap-3">
        <Avatar
          initials={item.recipient.initials}
          tone={item.recipient.tone}
          imageUrl={item.recipient.profileImageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm font-semibold">{item.recipient.name}</h3>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {item.recipient.userId} · {item.skill}
          </p>
        </div>
        <span className="text-[10px] text-muted-foreground">{item.submitted}</span>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <Stars value={Math.round(item.overallRating)} />
        <span className="text-xs font-bold">{item.overallRating.toFixed(1)}</span>
      </div>
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        {item.written ? `“${item.written}”` : "No comments were added."}
      </p>
      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
        <span className="text-[10px] text-muted-foreground">
          Session: {displayDate(item.sessionDate)}
        </span>
        <Button variant="ghost" size="sm" onClick={onOpen}>
          View details <ChevronRight size={14} />
        </Button>
      </div>
    </article>
  );
}

function DetailsModal({ item, onClose }: { item: FeedbackRecord; onClose: () => void }) {
  return (
    <Modal title="Feedback details" onClose={onClose} wide>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar
              initials={item.reviewer.initials}
              tone={item.reviewer.tone}
              imageUrl={item.reviewer.profileImageUrl}
              size="lg"
            />
            <div>
              <p className="text-[10px] uppercase tracking-[.14em] text-muted-foreground">
                Reviewed by
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold">{item.reviewer.name}</h3>
              <p className="text-xs text-cyan">{item.reviewer.userId}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground">Overall rating</p>
            <div className="mt-1 flex items-center gap-2">
              <Stars value={Math.round(item.overallRating)} />
              <strong>{item.overallRating.toFixed(1)}</strong>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/25 p-4">
          <p className="eyebrow">
            <span /> Exchange
          </p>
          <p className="mt-2 text-sm font-semibold">{item.session}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {item.skill} · {item.experience} · {displayDate(item.sessionDate)}
          </p>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Category ratings
          </p>
          <div className="mt-3">
            <CategoryRatings categories={item.categories} />
          </div>
        </div>
        <blockquote className="rounded-xl border-l-2 border-cyan bg-cyan/5 p-4 text-sm leading-7 text-muted-foreground">
          {item.written ? `“${item.written}”` : "No comments were added."}
        </blockquote>
        <p className="text-[10px] text-muted-foreground">Submitted {item.submitted}</p>
      </div>
    </Modal>
  );
}

function GiveFeedbackModal({
  sessions,
  reviewedSessionIds,
  loading,
  loadError,
  isSubmitting,
  submitError,
  onClose,
  onSubmit,
}: {
  sessions: CompletedFeedbackSession[];
  reviewedSessionIds: Set<number>;
  loading: boolean;
  loadError: string | null;
  isSubmitting: boolean;
  submitError: string | null;
  onClose: () => void;
  onSubmit: (sessionId: number, request: SubmitFeedbackRequest) => void;
}) {
  const [step, setStep] = useState(1);
  const [query, setQuery] = useState("");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [ratings, setRatings] = useState<FeedbackCategories>({
    knowledge: 0,
    communication: 0,
    experience: 0,
    punctuality: 0,
    cooperation: 0,
  });
  const [comments, setComments] = useState("");
  const [validationError, setValidationError] = useState("");
  const session = sessions.find((item) => item.sessionId === sessionId);
  const sessionAlreadyReviewed = sessionId !== null && reviewedSessionIds.has(sessionId);
  const average = Object.values(ratings).every(Boolean)
    ? Object.values(ratings).reduce((sum, value) => sum + value, 0) / 5
    : 0;
  const filtered = sessions.filter((item) =>
    `${item.peer.fullName} ${item.peer.userCode} ${item.title}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const setRating = (key: Category, value: number) =>
    setRatings((current) => ({ ...current, [key]: value }));
  const submit = () => {
    if (!session || sessionAlreadyReviewed) return;
    if (Object.values(ratings).some((value) => value < 1 || value > 5)) {
      setValidationError("Rate all five categories from 1 to 5 stars.");
      return;
    }
    setValidationError("");
    onSubmit(session.sessionId, {
      knowledgeRating: ratings.knowledge,
      communicationRating: ratings.communication,
      experienceRating: ratings.experience,
      punctualityRating: ratings.punctuality,
      cooperationRating: ratings.cooperation,
      comments: comments.trim() || null,
    });
  };
  return (
    <Modal title="Give feedback" onClose={onClose} wide>
      <div className="mb-6 flex items-center gap-2">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="flex flex-1 items-center gap-2">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-bold ${step >= item ? "bg-cyan text-background" : "bg-background/70 text-muted-foreground"}`}
            >
              {item}
            </span>
            <span
              className={`hidden h-1 flex-1 rounded-full sm:block ${step > item ? "bg-cyan" : "bg-background/70"}`}
            />
          </div>
        ))}
      </div>
      {step === 1 ? (
        <div>
          <p className="text-sm font-semibold">Who would you like to review?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose the other participant from a completed Skill Exchange session.
          </p>
          <div className="relative mt-4">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              size={15}
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search student or User ID"
              className="h-10 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
            />
          </div>
          <div className="mt-3 grid gap-2">
            {loading ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                Loading completed sessions…
              </p>
            ) : null}
            {loadError ? (
              <p role="alert" className="p-4 text-center text-xs text-destructive">
                {loadError}
              </p>
            ) : null}
            {!loading &&
              !loadError &&
              filtered.map((item) => {
                const alreadyReviewed = reviewedSessionIds.has(item.sessionId);
                return (
                  <button
                    key={item.sessionId}
                    disabled={alreadyReviewed}
                    onClick={() => {
                      setSessionId(item.sessionId);
                      setValidationError("");
                    }}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${sessionId === item.sessionId ? "border-cyan/40 bg-cyan/10" : "border-transparent bg-background/25 hover:border-cyan/25"} disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <Avatar
                      initials={nameInitials(item.peer.fullName)}
                      tone={toneFor(item.peer.userId)}
                      imageUrl={item.peer.profileImageUrl}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block text-xs">{item.peer.fullName}</strong>
                      <span className="text-[10px] text-muted-foreground">
                        {item.peer.userCode} · {item.title} · {displayDate(item.scheduledDate)}
                      </span>
                    </span>
                    {alreadyReviewed ? (
                      <span className="text-[9px] text-muted-foreground">Reviewed</span>
                    ) : sessionId === item.sessionId ? (
                      <Check className="text-cyan" size={16} />
                    ) : null}
                  </button>
                );
              })}
            {!loading && !loadError && filtered.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">
                {sessions.length
                  ? "No completed sessions match your search."
                  : "No completed sessions are available for feedback."}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      {step === 2 && session ? (
        <div>
          <p className="text-sm font-semibold">Confirm the exchange</p>
          <div className="mt-4 rounded-xl border border-cyan/30 bg-cyan/8 p-4">
            <div className="flex items-center gap-3">
              <Avatar
                initials={nameInitials(session.peer.fullName)}
                tone={toneFor(session.peer.userId)}
                imageUrl={session.peer.profileImageUrl}
                size="sm"
              />
              <div>
                <strong className="block text-sm">{session.peer.fullName}</strong>
                <span className="text-[10px] text-muted-foreground">{session.peer.userCode}</span>
              </div>
            </div>
            <div className="mt-4 border-t border-border/60 pt-3">
              <p className="text-xs font-semibold">{session.title}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {session.skillName} · {session.exchangeType.toLowerCase()} ·{" "}
                {displayDate(session.scheduledDate)}
              </p>
            </div>
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <div>
          <p className="text-sm font-semibold">How was your experience?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Rate each category from 1 to 5 stars.
          </p>
          <div className="mt-5 grid gap-3">
            {categoryLabels.map(({ key, label }) => (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/25 px-3 py-3"
              >
                <span className="text-xs text-muted-foreground">{label}</span>
                <Stars
                  value={ratings[key]}
                  interactive
                  onChange={(value) => setRating(key, value)}
                />
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between rounded-lg bg-cyan/8 px-4 py-3">
            <span className="text-xs font-semibold">Estimated overall rating</span>
            <span className="flex items-center gap-2 font-display text-lg font-semibold">
              {average ? average.toFixed(1) : "—"}
              <Star size={17} className="fill-[#f6ca74] text-[#f6ca74]" />
            </span>
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">
            The saved overall rating is calculated by the database.
          </p>
        </div>
      ) : null}
      {step === 4 ? (
        <div>
          <p className="text-sm font-semibold">Add an optional comment</p>
          <textarea
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            rows={6}
            maxLength={5000}
            placeholder="Share anything else about your experience (optional)"
            className="mt-4 w-full resize-none rounded-xl border border-border bg-background/40 p-3 text-xs leading-6 outline-none focus:border-cyan/50"
          />
          <div className="mt-3 flex items-start gap-2 text-[10px] text-muted-foreground">
            <CircleHelp size={14} className="mt-0.5 shrink-0 text-cyan" />
            Thoughtful, specific feedback helps your learning partner grow.
          </div>
        </div>
      ) : null}
      {validationError ? (
        <p role="alert" className="mt-4 text-xs text-destructive">
          {validationError}
        </p>
      ) : null}
      {submitError ? (
        <p role="alert" className="mt-4 text-xs text-destructive">
          {submitError}
        </p>
      ) : null}
      <div className="mt-6 flex justify-between gap-2 border-t border-border/70 pt-4">
        <Button
          variant="ghost"
          disabled={isSubmitting}
          onClick={step === 1 ? onClose : () => setStep((current) => current - 1)}
        >
          {step === 1 ? (
            "Cancel"
          ) : (
            <>
              <ChevronLeft size={15} /> Back
            </>
          )}
        </Button>
        {step < 4 ? (
          <Button
            disabled={
              (step === 1 && (!session || sessionAlreadyReviewed)) ||
              (step === 2 && !session) ||
              (step === 1 && (loading || Boolean(loadError)))
            }
            onClick={() => setStep((current) => current + 1)}
          >
            Continue <ChevronRight size={15} />
          </Button>
        ) : (
          <Button disabled={!session || sessionAlreadyReviewed || isSubmitting} onClick={submit}>
            <Send size={15} />
            {isSubmitting ? "Submitting…" : "Submit Feedback"}
          </Button>
        )}
      </div>
    </Modal>
  );
}

export function FeedbackPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState<"received" | "given">("received");
  const [filter, setFilter] = useState("All Reviews");
  const [skillFilter, setSkillFilter] = useState("All skills");
  const [sort, setSort] = useState("Newest first");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [page, setPage] = useState(0);
  const [details, setDetails] = useState<FeedbackRecord | null>(null);
  const [giveOpen, setGiveOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const statisticsQuery = useQuery({
    queryKey: ["feedback", "statistics"],
    queryFn: ({ signal }) => getFeedbackStatistics(signal),
  });
  const pageRating = /^([1-5]) Stars$/.exec(filter)?.[1];
  const recentDays = filter === "Recent Feedback" ? 30 : undefined;
  const givenPageQuery = useQuery({
    queryKey: [
      ...feedbackQueryKeys.given,
      "page",
      page,
      debouncedQuery,
      pageRating ?? "all",
      skillFilter,
      recentDays ?? 0,
      sort,
    ],
    queryFn: ({ signal }) =>
      getGivenFeedbackPage(
        {
          page,
          size: DEFAULT_PAGE_SIZE,
          search: debouncedQuery,
          ...(skillFilter !== "All skills" ? { skill: skillFilter } : {}),
          ...(recentDays ? { days: recentDays } : {}),
          sort: sort === "Highest rating" ? "overallRating" : "createdAt",
          direction: sort === "Highest rating" ? "desc" : "desc",
          ...(pageRating ? { rating: Number(pageRating) } : {}),
        },
        signal,
      ),
  });
  const receivedPageQuery = useQuery({
    queryKey: [
      ...feedbackQueryKeys.received,
      "page",
      page,
      debouncedQuery,
      pageRating ?? "all",
      skillFilter,
      recentDays ?? 0,
      sort,
    ],
    queryFn: ({ signal }) =>
      getReceivedFeedbackPage(
        {
          page,
          size: DEFAULT_PAGE_SIZE,
          search: debouncedQuery,
          ...(skillFilter !== "All skills" ? { skill: skillFilter } : {}),
          ...(recentDays ? { days: recentDays } : {}),
          sort: sort === "Highest rating" ? "overallRating" : "createdAt",
          direction: "desc",
          ...(pageRating ? { rating: Number(pageRating) } : {}),
        },
        signal,
      ),
  });
  const sessionsQuery = useQuery({
    queryKey: feedbackQueryKeys.eligibleSessions,
    queryFn: ({ signal }) => getExchangeSessions("past", signal),
  });
  const sessions = useMemo(
    () =>
      (sessionsQuery.data ?? [])
        .map((session) => (user ? mapSession(session, user.userId) : null))
        .filter((session): session is CompletedFeedbackSession => session !== null),
    [sessionsQuery.data, user],
  );
  const sessionDetails = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const reviewedSessionIds = useMemo(
    () => new Set(statisticsQuery.data?.reviewedSessionIds ?? []),
    [statisticsQuery.data?.reviewedSessionIds],
  );

  const submitMutation = useMutation({
    mutationFn: ({ sessionId, request }: { sessionId: number; request: SubmitFeedbackRequest }) =>
      submitSessionFeedback(sessionId, request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: feedbackQueryKeys.given }),
        queryClient.invalidateQueries({ queryKey: feedbackQueryKeys.received }),
        queryClient.invalidateQueries({ queryKey: feedbackQueryKeys.eligibleSessions }),
        queryClient.invalidateQueries({ queryKey: ["feedback", "statistics"] }),
        queryClient.invalidateQueries({ queryKey: exchangeSessionQueryKey }),
      ]);
      setGiveOpen(false);
      setTab("given");
      setNotice("Feedback submitted successfully.");
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["feedback", "statistics"] });
    },
  });

  const activeQuery = tab === "received" ? receivedPageQuery : givenPageQuery;
  const active = useMemo(
    () => (activeQuery.data?.content ?? []).map((item) => mapFeedback(item, sessionDetails)),
    [activeQuery.data?.content, sessionDetails],
  );
  const skills = [
    "All skills",
    ...(tab === "received"
      ? (statisticsQuery.data?.receivedSkills ?? [])
      : (statisticsQuery.data?.givenSkills ?? [])),
  ];
  const visible = active;

  const feedbackLoadError = statisticsQuery.isError;
  const submitError = submitMutation.isError ? errorMessage(submitMutation.error) : null;
  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Feedback" />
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
                  <span /> Community trust
                </span>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Feedback & Reviews
                </h1>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                  Share your experience, appreciate your learning partners and grow together.
                </p>
              </div>
            </div>
            <Button onClick={() => setGiveOpen(true)} className="mt-1">
              <Plus size={16} />
              <span className="hidden sm:inline">Give Feedback</span>
            </Button>
          </header>
          <div className="mt-8 flex gap-1 rounded-xl border border-border/70 bg-surface/40 p-1 sm:w-fit">
            <button
              onClick={() => {
                setTab("received");
                setPage(0);
              }}
              className={`rounded-lg px-4 py-2.5 text-xs font-bold transition-colors ${tab === "received" ? "bg-cyan text-background" : "text-muted-foreground hover:text-foreground"}`}
            >
              Feedback Received{" "}
              <span className="ml-1 opacity-70">
                {statisticsQuery.isLoading || statisticsQuery.isError
                  ? "—"
                  : (statisticsQuery.data?.receivedCount ?? 0)}
              </span>
            </button>
            <button
              onClick={() => {
                setTab("given");
                setPage(0);
              }}
              className={`rounded-lg px-4 py-2.5 text-xs font-bold transition-colors ${tab === "given" ? "bg-cyan text-background" : "text-muted-foreground hover:text-foreground"}`}
            >
              Feedback Given{" "}
              <span className="ml-1 opacity-70">
                {statisticsQuery.isLoading || statisticsQuery.isError
                  ? "—"
                  : (statisticsQuery.data?.givenCount ?? 0)}
              </span>
            </button>
          </div>
          {feedbackLoadError ? (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
            >
              {`Feedback statistics could not be loaded: ${errorMessage(statisticsQuery.error)}`}
            </p>
          ) : null}
          <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryCard
              icon={Star}
              label="Overall average"
              value={
                statisticsQuery.isLoading || statisticsQuery.isError ? (
                  "—"
                ) : (
                  <Average
                    average={statisticsQuery.data?.averageRating ?? null}
                    count={statisticsQuery.data?.receivedCount ?? 0}
                  />
                )
              }
              detail="Database generated ratings received"
              tone="bg-[#f6ca74]/10 text-[#f6ca74]"
            />
            <SummaryCard
              icon={MessageSquareQuote}
              label="Feedback received"
              value={
                statisticsQuery.isLoading || statisticsQuery.isError
                  ? "—"
                  : (statisticsQuery.data?.receivedCount ?? 0)
              }
              detail="From learning partners"
              tone="bg-cyan/10 text-cyan"
            />
            <SummaryCard
              icon={ThumbsUp}
              label="Feedback given"
              value={
                statisticsQuery.isLoading || statisticsQuery.isError
                  ? "—"
                  : (statisticsQuery.data?.givenCount ?? 0)
              }
              detail="Reviews you have shared"
              tone="bg-violet/10 text-[#c7baff]"
            />
            <SummaryCard
              icon={BookOpen}
              label="Completed exchanges"
              value={sessionsQuery.isLoading || sessionsQuery.isError ? "—" : sessions.length}
              detail="Completed Skill Exchange sessions"
              tone="bg-magenta/10 text-magenta"
            />
            <RatingBreakdown
              counts={Object.fromEntries(
                (statisticsQuery.data?.ratingCounts ?? []).map(({ rating, count }) => [
                  rating,
                  count,
                ]),
              )}
              loading={statisticsQuery.isLoading}
              error={statisticsQuery.isError}
            />
          </section>
          {sessionsQuery.isError ? (
            <p role="alert" className="mt-4 text-xs text-destructive">
              Completed exchanges could not be loaded: {errorMessage(sessionsQuery.error)}
            </p>
          ) : null}
          <section className="mt-8 rounded-2xl border border-border/70 bg-surface/25 p-4 sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <p className="eyebrow">
                  <span /> Your community voice
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold">
                  {tab === "received"
                    ? "Feedback from learning partners"
                    : "Reviews you have shared"}
                </h2>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    size={14}
                  />
                  <input
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(0);
                    }}
                    placeholder="Search name or User ID"
                    className="h-9 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50 sm:w-52"
                  />
                </div>
                <select
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value);
                    setPage(0);
                  }}
                  className="h-9 rounded-lg border border-border bg-background/45 px-3 text-xs outline-none"
                >
                  <option>All Reviews</option>
                  <option>5 Stars</option>
                  <option>4 Stars</option>
                  <option>3 Stars</option>
                  <option>Recent Feedback</option>
                </select>
                <select
                  value={skillFilter}
                  onChange={(event) => {
                    setSkillFilter(event.target.value);
                    setPage(0);
                  }}
                  className="h-9 rounded-lg border border-border bg-background/45 px-3 text-xs outline-none"
                >
                  {skills.map((skill) => (
                    <option key={skill}>{skill}</option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    setPage(0);
                    setSort(sort === "Newest first" ? "Highest rating" : "Newest first");
                  }}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs text-muted-foreground hover:border-cyan/40 hover:text-cyan"
                >
                  <ArrowDownUp size={14} />
                  {sort}
                </button>
              </div>
            </div>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {activeQuery.isLoading ? (
                <p className="col-span-full p-8 text-center text-xs text-muted-foreground">
                  Loading feedback…
                </p>
              ) : null}
              {!activeQuery.isError && !activeQuery.isLoading && visible.length
                ? visible.map((item) =>
                    tab === "received" ? (
                      <FeedbackCard key={item.id} item={item} onOpen={() => setDetails(item)} />
                    ) : (
                      <GivenCard key={item.id} item={item} onOpen={() => setDetails(item)} />
                    ),
                  )
                : null}
              {!activeQuery.isError && !activeQuery.isLoading && visible.length === 0 ? (
                <div className="col-span-full rounded-xl border border-dashed border-border p-10 text-center">
                  <FileText className="mx-auto text-cyan/70" size={28} />
                  <h3 className="mt-3 font-display font-semibold">
                    {tab === "received"
                      ? "You haven't received feedback yet."
                      : "You haven't reviewed anyone yet."}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-muted-foreground">
                    {tab === "received"
                      ? "Complete a skill exchange to start building your reputation."
                      : "Share your experience after completing a skill exchange."}
                  </p>
                  {tab === "given" ? (
                    <Button className="mt-4" onClick={() => setGiveOpen(true)}>
                      <Plus size={15} />
                      Give Feedback
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
            {activeQuery.isError ? (
              <p role="alert" className="mt-3 text-xs text-destructive">
                Feedback could not be loaded: {errorMessage(activeQuery.error)}
              </p>
            ) : null}
            <PaginationControls result={activeQuery.data} onPageChange={setPage} className="mt-5" />
          </section>
        </div>
      </main>
      {details ? <DetailsModal item={details} onClose={() => setDetails(null)} /> : null}
      {giveOpen ? (
        <GiveFeedbackModal
          sessions={sessions}
          reviewedSessionIds={reviewedSessionIds}
          loading={sessionsQuery.isLoading || statisticsQuery.isLoading}
          loadError={
            sessionsQuery.isError
              ? errorMessage(sessionsQuery.error)
              : statisticsQuery.isError
                ? errorMessage(statisticsQuery.error)
                : null
          }
          isSubmitting={submitMutation.isPending}
          submitError={submitError}
          onClose={() => setGiveOpen(false)}
          onSubmit={(sessionId, request) => submitMutation.mutate({ sessionId, request })}
        />
      ) : null}
      {notice ? (
        <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs shadow-xl">
          <Check size={15} className="text-cyan" />
          {notice}
          <button onClick={() => setNotice("")} className="ml-2 text-muted-foreground">
            <X size={13} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
