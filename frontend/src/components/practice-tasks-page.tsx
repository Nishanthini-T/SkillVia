import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Filter,
  Link2,
  Menu,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Sidebar } from "@/components/home-dashboard";
import { PaginationControls } from "@/components/pagination-controls";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  connectionQueryKeys,
  connectionTone,
  getAcceptedConnections,
  type ConnectionDto,
} from "@/lib/connection-api";
import { useAuth } from "@/lib/auth-context";
import type { UserSkillDto } from "@/lib/profile-api";
import { apiRequest } from "@/lib/api";
import { DEFAULT_PAGE_SIZE, type PageResponse } from "@/lib/pagination";
import {
  addTaskResource,
  cancelPracticeTask,
  createPracticeTask,
  deleteTaskResource,
  getPracticeTasks,
  getTaskSubmissions,
  practiceTaskActivityQueryKey,
  practiceTaskDashboardQueryKey,
  practiceTaskQueryKey,
  reviewTaskSubmission,
  submitPracticeTask,
  updatePracticeTask,
  updateTaskResource,
  type PracticeTaskDto,
  type TaskCreateRequest,
  type TaskResourceRequest,
  type TaskSubmissionDto,
  type TaskSubmissionRequest,
  type TaskUpdateRequest,
} from "@/lib/practice-task-api";

type TaskStatus =
  | "Assigned"
  | "In Progress"
  | "Submitted"
  | "Revision Requested"
  | "Completed"
  | "Overdue"
  | "Cancelled";
type TaskTone = "cyan" | "violet" | "magenta" | "amber";
const tones: Record<TaskTone, string> = {
  cyan: "border-cyan/45 bg-cyan/15 text-cyan",
  violet: "border-violet/50 bg-violet/15 text-[#c7baff]",
  magenta: "border-magenta/45 bg-magenta/15 text-magenta",
  amber: "border-[#f6ca74]/45 bg-[#f6ca74]/10 text-[#f6ca74]",
};
const statusStyles: Record<TaskStatus, string> = {
  Assigned: "border-cyan/25 bg-cyan/8 text-cyan",
  "In Progress": "border-violet/25 bg-violet/8 text-[#c7baff]",
  Submitted: "border-[#f6ca74]/25 bg-[#f6ca74]/8 text-[#f6ca74]",
  "Revision Requested": "border-magenta/25 bg-magenta/8 text-magenta",
  Completed: "border-[#71e6b0]/25 bg-[#71e6b0]/8 text-[#71e6b0]",
  Overdue: "border-magenta/25 bg-magenta/8 text-magenta",
  Cancelled: "border-border bg-background/40 text-muted-foreground",
};
type Peer = {
  id: number;
  name: string;
  code: string;
  initials: string;
  tone: TaskTone;
  profileImageUrl: string | null;
};
type TaskView = PracticeTaskDto & {
  statusLabel: TaskStatus;
  creatorTone: TaskTone;
  assigneeTone: TaskTone;
  difficultyLabel: string;
};
const statusFilterValues: Record<string, string | undefined> = {
  "All statuses": undefined,
  Assigned: "ASSIGNED",
  "In Progress": "IN_PROGRESS",
  Submitted: "SUBMITTED",
  "Revision Requested": "REVISION_REQUESTED",
  Completed: "COMPLETED",
  Overdue: "OVERDUE",
  Cancelled: "CANCELLED",
};
const taskTabs = [
  "All Tasks",
  "Assigned by Me",
  "Assigned to Me",
  "In Progress",
  "Submitted",
  "Completed",
  "Overdue",
] as const;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
function toPeer(connection: ConnectionDto, currentUserId: number): Peer {
  const user = connection.sender.userId === currentUserId ? connection.receiver : connection.sender;
  return {
    id: user.userId,
    name: user.fullName,
    code: user.userCode,
    initials: initials(user.fullName),
    tone: connectionTone(user.userId),
    profileImageUrl: user.profileImageUrl,
  };
}
function toTaskView(task: PracticeTaskDto): TaskView {
  const taskStatus: TaskStatus =
    task.status === "ASSIGNED"
      ? "Assigned"
      : task.status === "IN_PROGRESS"
        ? "In Progress"
        : task.status === "SUBMITTED"
          ? "Submitted"
          : task.status === "REVISION_REQUESTED"
            ? "Revision Requested"
            : task.status === "COMPLETED"
              ? "Completed"
              : task.status === "OVERDUE"
                ? "Overdue"
                : "Cancelled";
  return {
    ...task,
    statusLabel: taskStatus,
    creatorTone: connectionTone(task.creator.userId),
    assigneeTone: connectionTone(task.assignee.userId),
    difficultyLabel: task.difficulty
      ? task.difficulty[0] + task.difficulty.slice(1).toLowerCase()
      : "Not set",
  };
}
function dateLabel(value: string | null) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "No due date"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}
function dateTimeInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
function dateTimeRequest(value: string) {
  return value ? new Date(value).toISOString() : null;
}
function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
function validHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function Avatar({
  name,
  tone,
  imageUrl,
  small = false,
}: {
  name: string;
  tone: TaskTone;
  imageUrl?: string | null;
  small?: boolean;
}) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border font-display font-semibold ${small ? "h-8 w-8 text-[9px]" : "h-10 w-10 text-[10px]"} ${tones[tone]}`}
    >
      {initials(name)}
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
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-border/80 bg-popover shadow-2xl shadow-black/40 ${wide ? "max-w-2xl" : "max-w-lg"}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/70 bg-popover/95 px-5 py-4 backdrop-blur">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </Button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
function Status({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-[9px] font-bold ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground">
      {label}
      {children}
    </label>
  );
}
function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-10 w-full rounded-lg border border-border bg-background/45 px-3 text-xs outline-none focus:border-cyan/50"
    >
      {placeholder ? <option value="">{placeholder}</option> : null}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function TaskCard({
  task,
  currentUserId,
  onDetails,
  onSubmit,
  onReview,
  onEdit,
  onCancel,
}: {
  task: TaskView;
  currentUserId: number;
  onDetails: () => void;
  onSubmit: () => void;
  onReview: (submission: TaskSubmissionDto) => void;
  onEdit: () => void;
  onCancel: () => void;
}) {
  const submissionQuery = useQuery({
    queryKey: [...practiceTaskQueryKey, task.taskId, "submissions"],
    queryFn: ({ signal }) => getTaskSubmissions(task.taskId, signal),
  });
  const isCreator = task.creator.userId === currentUserId;
  const isAssignee = task.assignee.userId === currentUserId;
  const latest = submissionQuery.data?.at(-1);
  const editable = isCreator && !["COMPLETED", "CANCELLED"].includes(task.status);
  const submittable =
    isAssignee &&
    ["ASSIGNED", "IN_PROGRESS", "REVISION_REQUESTED", "OVERDUE"].includes(task.status);
  return (
    <article className="rounded-xl border border-border/70 bg-surface/55 p-5 transition-all hover:-translate-y-0.5 hover:border-cyan/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-[.14em] text-cyan">
              {task.skill.skillName}
            </span>
            <Status status={task.statusLabel} />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold">{task.title}</h3>
        </div>
        <span className="rounded-full border border-border bg-background/30 px-2 py-1 text-[9px] text-muted-foreground">
          {task.difficultyLabel}
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        {task.description || "No description provided."}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <CalendarDays size={12} className="text-cyan" /> Due {dateLabel(task.dueAt)}
        </span>
        <span className="flex items-center gap-1">
          <Clock3 size={12} className="text-violet" /> Updated {dateLabel(task.updatedAt)}
        </span>
        {task.resources.length ? (
          <span className="flex items-center gap-1">
            <Link2 size={12} className="text-magenta" /> {task.resources.length} resource
            {task.resources.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
      <div className="mt-4 grid gap-2 border-t border-border/60 pt-4 text-[10px] sm:grid-cols-2">
        <span className="flex items-center gap-2">
          <Avatar
            name={task.creator.fullName}
            tone={task.creatorTone}
            imageUrl={task.creator.profileImageUrl}
            small
          />
          <span className="min-w-0">
            <span className="block text-muted-foreground">Created by</span>
            <strong className="block truncate">{task.creator.fullName}</strong>
          </span>
        </span>
        <span className="flex items-center gap-2">
          <Avatar
            name={task.assignee.fullName}
            tone={task.assigneeTone}
            imageUrl={task.assignee.profileImageUrl}
            small
          />
          <span className="min-w-0">
            <span className="block text-muted-foreground">Assigned to</span>
            <strong className="block truncate">{task.assignee.fullName}</strong>
          </span>
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onDetails}>
          View Details
        </Button>
        {submittable ? (
          <Button size="sm" onClick={onSubmit}>
            {task.status === "REVISION_REQUESTED" ? "Resubmit Work" : "Submit Work"}
          </Button>
        ) : null}
        {isCreator && latest?.status === "SUBMITTED" ? (
          <Button size="sm" onClick={() => onReview(latest)}>
            Review Submission
          </Button>
        ) : null}
        {editable ? (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil size={13} /> Edit
          </Button>
        ) : null}
        {editable ? (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <Trash2 size={13} /> Cancel
          </Button>
        ) : null}
        {submissionQuery.isError ? (
          <span className="self-center text-[10px] text-destructive">
            Submission data unavailable
          </span>
        ) : null}
      </div>
    </article>
  );
}

function TaskFormModal({
  task,
  peers,
  skills,
  peersLoading,
  skillsLoading,
  peersError,
  skillsError,
  onClose,
  onSave,
  busy,
  submitError,
}: {
  task: TaskView | null;
  peers: Peer[];
  skills: UserSkillDto[];
  peersLoading: boolean;
  skillsLoading: boolean;
  peersError: boolean;
  skillsError: boolean;
  onClose: () => void;
  onSave: (
    request: TaskCreateRequest | TaskUpdateRequest,
    resources: TaskResourceRequest[],
  ) => void;
  busy: boolean;
  submitError: string;
}) {
  const [assigneeId, setAssigneeId] = useState(task ? String(task.assignee.userId) : "");
  const [skillId, setSkillId] = useState(task ? String(task.skill.skillId) : "");
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [objectives, setObjectives] = useState(task?.learningObjectives ?? "");
  const [difficulty, setDifficulty] = useState(task?.difficulty ?? "EASY");
  const [dueAt, setDueAt] = useState(dateTimeInput(task?.dueAt));
  const [resourcesText, setResourcesText] = useState(
    task?.resources
      .map(
        (resource) =>
          `${resource.resourceTitle ?? ""}|${resource.resourceUrl}|${resource.resourceType ?? ""}`,
      )
      .join("\n") ?? "",
  );
  const [validationError, setValidationError] = useState("");
  const [peerSearch, setPeerSearch] = useState("");
  const peer = peers.find((item) => item.id === Number(assigneeId));
  const taskSkill = skills.find((item) => item.skillId === Number(skillId));
  const resources = resourcesText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [first = "", second = "", third = ""] = line.split("|");
      const hasUrlField = line.includes("|");
      return {
        resourceTitle: hasUrlField ? first.trim() || null : null,
        resourceUrl: hasUrlField ? second.trim() : first.trim(),
        resourceType: hasUrlField ? third.trim() || null : null,
      };
    });
  const submit = () => {
    setValidationError("");
    if (!task && !peer) return setValidationError("Choose an accepted connection.");
    if (!task && !taskSkill) return setValidationError("Choose one of your registered skills.");
    if (!title.trim()) return setValidationError("Enter a task title.");
    if (!dueAt || new Date(dueAt).getTime() <= Date.now())
      return setValidationError("Choose a future due date and time.");
    const badResource = resources.find(
      (resource) => resource.resourceUrl && !validHttpUrl(resource.resourceUrl),
    );
    if (badResource || resources.some((resource) => !resource.resourceUrl))
      return setValidationError("Each resource must have a valid http:// or https:// URL.");
    const base = {
      title: title.trim(),
      description: description.trim() || null,
      learningObjectives: objectives.trim() || null,
      difficulty: difficulty as TaskCreateRequest["difficulty"],
      dueAt: dateTimeRequest(dueAt),
    };
    if (task) onSave(base, resources);
    else
      onSave(
        { ...base, assigneeId: Number(assigneeId), skillId: Number(skillId), resources },
        resources,
      );
  };
  return (
    <Modal title={task ? "Edit practice task" : "Create new practice task"} onClose={onClose} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        {!task ? (
          <>
            <Field label="Assign to an accepted connection">
              {peersLoading ? (
                <p className="text-xs">Loading accepted connections…</p>
              ) : peersError ? (
                <p className="text-xs text-destructive">
                  Accepted connections could not be loaded.
                </p>
              ) : peers.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs normal-case">
                  No accepted connections available.{" "}
                  <Link to="/connections" className="text-cyan">
                    View connections
                  </Link>
                </p>
              ) : (
                <>
                  <input
                    value={peerSearch}
                    onChange={(event) => setPeerSearch(event.target.value)}
                    placeholder="Search connected users"
                    className="field-input"
                  />
                  <Select
                    value={assigneeId}
                    onChange={setAssigneeId}
                    placeholder="Choose a connection"
                    options={peers
                      .filter((item) =>
                        `${item.name} ${item.code}`
                          .toLowerCase()
                          .includes(peerSearch.toLowerCase()),
                      )
                      .map((item) => ({
                        value: String(item.id),
                        label: `${item.name} · ${item.code}`,
                      }))}
                  />
                </>
              )}
            </Field>
            <Field label="Your registered skill">
              {skillsLoading ? (
                <p className="text-xs">Loading skills…</p>
              ) : skillsError ? (
                <p className="text-xs text-destructive">
                  Your registered skills could not be loaded.
                </p>
              ) : skills.length ? (
                <Select
                  value={skillId}
                  onChange={setSkillId}
                  placeholder="Choose a skill"
                  options={skills.map((skill) => ({
                    value: String(skill.skillId),
                    label: `${skill.skillName} · ${skill.categoryName}`,
                  }))}
                />
              ) : (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs normal-case">
                  Add a skill to your profile first.{" "}
                  <Link to="/profile" className="text-cyan">
                    Manage skills
                  </Link>
                </p>
              )}
            </Field>
          </>
        ) : (
          <div className="sm:col-span-2 rounded-lg border border-border p-3 text-xs text-muted-foreground">
            <strong className="text-foreground">Assigned to {task.assignee.fullName}</strong> ·{" "}
            {task.skill.skillName}
          </div>
        )}
        <Field label="Task title">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={150}
            className="field-input"
            placeholder="Task title"
          />
        </Field>
        <Field label="Difficulty">
          <Select
            value={difficulty}
            onChange={(value) => setDifficulty(value as TaskCreateRequest["difficulty"])}
            options={[
              { value: "EASY", label: "Easy" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HARD", label: "Hard" },
            ]}
          />
        </Field>
        <Field label="Description">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={10000}
            className="field-input"
            placeholder="What should your peer practice?"
          />
        </Field>
        <Field label="Learning objectives (one per line)">
          <textarea
            value={objectives}
            onChange={(event) => setObjectives(event.target.value)}
            rows={3}
            className="field-input"
            placeholder="Add objectives"
          />
        </Field>
        <Field label="Due date and time">
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            className="field-input"
          />
        </Field>
        <Field label="Resources (one per line: optional title|URL|type)">
          <textarea
            value={resourcesText}
            onChange={(event) => setResourcesText(event.target.value)}
            rows={3}
            className="field-input"
            placeholder="Reference guide|https://example.org/guide|LINK"
          />
        </Field>
      </div>
      {validationError || submitError ? (
        <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
          {validationError || submitError}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button
          disabled={
            busy ||
            peersLoading ||
            skillsLoading ||
            peersError ||
            skillsError ||
            (!task && (peers.length === 0 || skills.length === 0))
          }
          onClick={submit}
        >
          {busy ? (
            "Saving…"
          ) : task ? (
            "Save Changes"
          ) : (
            <>
              <Send size={15} /> Assign Task
            </>
          )}
        </Button>
      </div>
    </Modal>
  );
}

function SubmissionModal({
  task,
  onClose,
  onSubmit,
  busy,
  error,
}: {
  task: TaskView;
  onClose: () => void;
  onSubmit: (request: TaskSubmissionRequest) => void;
  busy: boolean;
  error: string;
}) {
  const [submissionText, setSubmissionText] = useState("");
  const [workUrl, setWorkUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [comments, setComments] = useState("");
  const [validationError, setValidationError] = useState("");
  const submit = () => {
    setValidationError("");
    if (![workUrl, githubUrl, demoUrl].some((value) => value.trim()))
      return setValidationError(
        "Add at least one Work URL, GitHub URL, or Demo URL before submitting.",
      );
    if ([workUrl, githubUrl, demoUrl].some((value) => value.trim() && !validHttpUrl(value.trim())))
      return setValidationError("Links must use http:// or https://.");
    onSubmit({
      submissionText: submissionText.trim() || null,
      workUrl: workUrl.trim() || null,
      githubUrl: githubUrl.trim() || null,
      demoUrl: demoUrl.trim() || null,
      additionalComments: comments.trim() || null,
    });
  };
  return (
    <Modal
      title={task.status === "REVISION_REQUESTED" ? "Resubmit your work" : "Submit your work"}
      onClose={onClose}
    >
      <p className="text-xs leading-5 text-muted-foreground">
        {task.title} · {task.skill.skillName}
      </p>
      <div className="mt-5 grid gap-4">
        <Field label="Work description">
          <textarea
            value={submissionText}
            onChange={(event) => setSubmissionText(event.target.value)}
            rows={4}
            maxLength={50000}
            className="field-input"
            placeholder="Describe your work and what you learned."
          />
        </Field>
        <Field label="Work or project link">
          <input
            value={workUrl}
            onChange={(event) => setWorkUrl(event.target.value)}
            maxLength={2048}
            className="field-input"
            placeholder="https://…"
          />
        </Field>
        <Field label="GitHub link">
          <input
            value={githubUrl}
            onChange={(event) => setGithubUrl(event.target.value)}
            maxLength={2048}
            className="field-input"
            placeholder="https://github.com/…"
          />
        </Field>
        <Field label="Demo link">
          <input
            value={demoUrl}
            onChange={(event) => setDemoUrl(event.target.value)}
            maxLength={2048}
            className="field-input"
            placeholder="https://…"
          />
        </Field>
        <Field label="Additional comments">
          <textarea
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            rows={2}
            maxLength={5000}
            className="field-input"
          />
        </Field>
      </div>
      {validationError || error ? (
        <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
          {validationError || error}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button disabled={busy} onClick={submit}>
          {busy ? (
            "Submitting…"
          ) : (
            <>
              <Send size={15} /> Submit work
            </>
          )}
        </Button>
      </div>
    </Modal>
  );
}

function ReviewModal({
  task,
  submission,
  onClose,
  onReview,
  busy,
  error,
}: {
  task: TaskView;
  submission: TaskSubmissionDto;
  onClose: () => void;
  onReview: (request: {
    decision: "APPROVED" | "REVISION_REQUESTED";
    reviewComments: string | null;
    score: number | null;
  }) => void;
  busy: boolean;
  error: string;
}) {
  const [comments, setComments] = useState("");
  const [score, setScore] = useState("");
  const [validationError, setValidationError] = useState("");
  const submit = (decision: "APPROVED" | "REVISION_REQUESTED") => {
    setValidationError("");
    const numeric = score.trim() ? Number(score) : null;
    if (
      numeric != null &&
      (!Number.isFinite(numeric) ||
        numeric < 0 ||
        numeric > 100 ||
        !/^\d+(\.\d{1,2})?$/.test(score))
    )
      return setValidationError("Score must be between 0 and 100 with up to two decimal places.");
    if (decision === "REVISION_REQUESTED" && !comments.trim())
      return setValidationError("Add review comments explaining the requested revisions.");
    onReview({ decision, reviewComments: comments.trim() || null, score: numeric });
  };
  return (
    <Modal title="Review submission" onClose={onClose} wide>
      <div className="flex items-center gap-3">
        <Avatar
          name={task.assignee.fullName}
          tone={task.assigneeTone}
          imageUrl={task.assignee.profileImageUrl}
        />
        <div>
          <h3 className="font-display font-semibold">{task.assignee.fullName}</h3>
          <p className="text-xs text-muted-foreground">
            Attempt {submission.attemptNumber} · {task.title}
          </p>
        </div>
      </div>
      <div className="mt-5 rounded-xl border border-border/70 bg-background/25 p-4 text-xs leading-6 text-muted-foreground">
        {submission.submissionText || submission.additionalComments || "No written description."}
        {[
          ["Work", submission.workUrl],
          ["GitHub", submission.githubUrl],
          ["Demo", submission.demoUrl],
        ].map(([label, href]) =>
          href ? (
            <p key={label} className="mt-2">
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cyan"
              >
                {label} link <ExternalLink size={12} />
              </a>
            </p>
          ) : null,
        )}
      </div>
      <div className="mt-4 grid gap-4">
        <Field label="Score (0 to 100, optional)">
          <input
            value={score}
            onChange={(event) => setScore(event.target.value)}
            type="number"
            min="0"
            max="100"
            step="0.01"
            className="field-input"
          />
        </Field>
        <Field label="Review comments">
          <textarea
            value={comments}
            onChange={(event) => setComments(event.target.value)}
            rows={4}
            maxLength={5000}
            className="field-input"
            placeholder="Share clear, helpful feedback."
          />
        </Field>
      </div>
      {validationError || error ? (
        <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
          {validationError || error}
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => submit("REVISION_REQUESTED")}>
          Request Revisions
        </Button>
        <Button disabled={busy} onClick={() => submit("APPROVED")}>
          <CheckCircle2 size={15} /> Approve & Complete
        </Button>
      </div>
    </Modal>
  );
}

function DetailsModal({
  task,
  currentUserId,
  onClose,
  onSubmit,
  onReview,
  onEdit,
  onCancel,
  onManageResources,
  busy,
  error,
}: {
  task: TaskView;
  currentUserId: number;
  onClose: () => void;
  onSubmit: () => void;
  onReview: (submission: TaskSubmissionDto) => void;
  onEdit: () => void;
  onCancel: () => void;
  onManageResources: () => void;
  busy: boolean;
  error: string;
}) {
  const submissionsQuery = useQuery({
    queryKey: [...practiceTaskQueryKey, task.taskId, "submissions"],
    queryFn: ({ signal }) => getTaskSubmissions(task.taskId, signal),
  });
  const creator = task.creator.userId === currentUserId;
  const assignee = task.assignee.userId === currentUserId;
  const latest = submissionsQuery.data?.at(-1);
  const canSubmit =
    assignee && ["ASSIGNED", "IN_PROGRESS", "REVISION_REQUESTED", "OVERDUE"].includes(task.status);
  const canEdit = creator && !["COMPLETED", "CANCELLED"].includes(task.status);
  return (
    <Modal title="Practice task details" onClose={onClose} wide>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[9px] font-bold uppercase tracking-[.14em] text-cyan">
            {task.skill.skillName}
          </span>
          <h3 className="mt-2 font-display text-xl font-semibold">{task.title}</h3>
        </div>
        <Status status={task.statusLabel} />
      </div>
      <p className="mt-5 text-sm leading-7 text-muted-foreground">
        {task.description || "No description provided."}
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border/70 bg-background/25 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">
            Learning objectives
          </p>
          {task.learningObjectives ? (
            <ul className="mt-3 grid gap-2 text-xs text-muted-foreground">
              {task.learningObjectives
                .split("\n")
                .filter(Boolean)
                .map((objective, index) => (
                  <li key={`${index}-${objective}`} className="flex gap-2">
                    <Check size={14} className="shrink-0 text-cyan" />
                    {objective}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">No objectives provided.</p>
          )}
        </div>
        <div className="rounded-xl border border-border/70 bg-background/25 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[.12em] text-muted-foreground">
            Schedule
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Assigned {dateLabel(task.assignedAt)}
            <br />
            Due {dateLabel(task.dueAt)}
            {task.dueAt
              ? ` at ${new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(task.dueAt))}`
              : ""}
          </p>
          <p className="mt-3 text-xs font-semibold">Difficulty: {task.difficultyLabel}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 text-xs">
        <p className="eyebrow">
          <span /> People
        </p>
        <p className="text-muted-foreground">
          Created by <strong className="text-foreground">{task.creator.fullName}</strong> (
          {task.creator.userCode}) · assigned to{" "}
          <strong className="text-foreground">{task.assignee.fullName}</strong> (
          {task.assignee.userCode})
        </p>
        <p className="eyebrow">
          <span /> Resources
        </p>
        {task.resources.length ? (
          <div className="grid gap-2">
            {task.resources.map((resource) => (
              <a
                key={resource.resourceId}
                href={resource.resourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-cyan hover:underline"
              >
                <Link2 size={13} />
                {resource.resourceTitle || resource.resourceUrl}
                <ExternalLink size={11} />
              </a>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">No resources added.</p>
        )}
        <p className="eyebrow">
          <span /> Submission history
        </p>
        {submissionsQuery.isLoading ? (
          <p className="text-muted-foreground">Loading submissions…</p>
        ) : submissionsQuery.isError ? (
          <p role="alert" className="text-destructive">
            Submission history could not be loaded.
          </p>
        ) : submissionsQuery.data?.length ? (
          <div className="grid gap-3">
            {submissionsQuery.data.map((submission) => (
              <div
                key={submission.submissionId}
                className="rounded-xl border border-border/70 bg-background/25 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>Attempt {submission.attemptNumber}</strong>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(submission.submittedAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                  {submission.submissionText ||
                    submission.additionalComments ||
                    "No written notes."}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {[
                    ["Work", submission.workUrl],
                    ["GitHub", submission.githubUrl],
                    ["Demo", submission.demoUrl],
                  ].map(([label, href]) =>
                    href ? (
                      <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan"
                      >
                        {label}
                        <ExternalLink size={11} />
                      </a>
                    ) : null,
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                  <span>Status: {submission.status.replaceAll("_", " ")}</span>
                  {submission.score != null ? <span>Score: {submission.score}/100</span> : null}
                  {submission.reviewComments ? (
                    <span>Review: {submission.reviewComments}</span>
                  ) : null}
                </div>
                {creator && submission.status === "SUBMITTED" ? (
                  <Button size="sm" className="mt-3" onClick={() => onReview(submission)}>
                    Review this attempt
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">No submissions yet.</p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border/70 pt-4">
        {canEdit ? (
          <>
            <Button variant="outline" onClick={onEdit}>
              <Pencil size={13} /> Edit task
            </Button>
            <Button variant="outline" onClick={onManageResources}>
              <Link2 size={13} /> Manage resources
            </Button>
            <Button variant="ghost" onClick={onCancel}>
              <Trash2 size={13} /> Cancel task
            </Button>
          </>
        ) : null}
        {canSubmit ? (
          <Button onClick={onSubmit}>
            {task.status === "REVISION_REQUESTED" ? "Resubmit Work" : "Submit Work"}
          </Button>
        ) : null}
        {creator && latest?.status === "SUBMITTED" ? (
          <Button onClick={() => onReview(latest)}>Review Submission</Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

export function PracticeTasksPage() {
  const { user, isRestoring } = useAuth();
  const enabled = Boolean(user) && !isRestoring;
  const client = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tab, setTab] = useState<(typeof taskTabs)[number]>("All Tasks");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [page, setPage] = useState(0);
  const [difficulty, setDifficulty] = useState("All difficulties");
  const [status, setStatus] = useState("All statuses");
  const [sort, setSort] = useState("Recently Assigned");
  const [details, setDetails] = useState<TaskView | null>(null);
  const [formTask, setFormTask] = useState<TaskView | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [submission, setSubmission] = useState<TaskView | null>(null);
  const [review, setReview] = useState<{ task: TaskView; submission: TaskSubmissionDto } | null>(
    null,
  );
  const [cancelTask, setCancelTask] = useState<TaskView | null>(null);
  const [resourceTask, setResourceTask] = useState<TaskView | null>(null);
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceError, setResourceError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const statusParam = statusFilterValues[status] ?? statusFilterValues[tab];
  const difficultyParam = difficulty === "All difficulties" ? undefined : difficulty.toUpperCase();
  const sortParam =
    sort === "Nearest Deadline"
      ? "dueAt"
      : sort === "Recently Updated"
        ? "updatedAt"
        : sort === "Difficulty Level"
          ? "difficulty"
          : "createdAt";
  const sortDirection = sort === "Nearest Deadline" || sort === "Difficulty Level" ? "asc" : "desc";
  const pageSize = tab === "All Tasks" || tab in statusFilterValues ? 10 : DEFAULT_PAGE_SIZE;
  const createdEnabled = tab !== "Assigned to Me";
  const assignedEnabled = tab !== "Assigned by Me";
  const createdQuery = useQuery({
    queryKey: [
      ...practiceTaskQueryKey,
      "created",
      page,
      pageSize,
      statusParam ?? "all",
      difficultyParam ?? "all",
      debouncedQuery,
      sort,
    ],
    queryFn: ({ signal }) =>
      getPracticeTasks(
        "created",
        {
          page,
          size: pageSize,
          ...(statusParam ? { status: statusParam } : {}),
          ...(difficultyParam ? { difficulty: difficultyParam } : {}),
          search: debouncedQuery,
          sort: sortParam,
          direction: sortDirection,
        },
        signal,
      ),
    enabled,
  });
  const assignedQuery = useQuery({
    queryKey: [
      ...practiceTaskQueryKey,
      "assigned",
      page,
      pageSize,
      statusParam ?? "all",
      difficultyParam ?? "all",
      debouncedQuery,
      sort,
    ],
    queryFn: ({ signal }) =>
      getPracticeTasks(
        "assigned",
        {
          page,
          size: pageSize,
          ...(statusParam ? { status: statusParam } : {}),
          ...(difficultyParam ? { difficulty: difficultyParam } : {}),
          search: debouncedQuery,
          sort: sortParam,
          direction: sortDirection,
        },
        signal,
      ),
    enabled,
  });
  const statusCounts = useQueries({
    queries: ["COMPLETED", "IN_PROGRESS", "SUBMITTED", "REVISION_REQUESTED"].flatMap(
      (countStatus) =>
        (["created", "assigned"] as const).map((role) => ({
          queryKey: [...practiceTaskQueryKey, "status-count", role, countStatus],
          queryFn: ({ signal }: { signal: AbortSignal }) =>
            getPracticeTasks(
              role,
              {
                page: 0,
                size: 1,
                status: countStatus,
              },
              signal,
            ),
          enabled,
        })),
    ),
  });
  const connectionsQuery = useQuery({
    queryKey: connectionQueryKeys.accepted,
    queryFn: ({ signal }) => getAcceptedConnections(signal),
    enabled,
  });
  const skillsQuery = useQuery({
    queryKey: ["user-skills", "me"],
    queryFn: ({ signal }) => apiRequest<UserSkillDto[]>("/user-skills/me", { signal }),
    enabled,
  });
  const created = useMemo(
    () => (createdQuery.data?.content ?? []).map(toTaskView),
    [createdQuery.data?.content],
  );
  const assigned = useMemo(
    () => (assignedQuery.data?.content ?? []).map(toTaskView),
    [assignedQuery.data?.content],
  );
  const tasks = useMemo(() => [...created, ...assigned], [created, assigned]);
  const peers = useMemo(
    () =>
      (connectionsQuery.data ?? [])
        .filter((connection) => connection.status === "ACCEPTED")
        .map((connection) => toPeer(connection, user?.userId ?? -1)),
    [connectionsQuery.data, user?.userId],
  );
  const filtered = useMemo(
    () =>
      [...tasks]
        .filter(
          (task) =>
            (tab !== "Assigned by Me" || task.creator.userId === user?.userId) &&
            (tab !== "Assigned to Me" || task.assignee.userId === user?.userId),
        )
        .sort((a, b) =>
          sort === "Difficulty Level"
            ? ["EASY", "MEDIUM", "HARD"].indexOf(a.difficulty ?? "") -
              ["EASY", "MEDIUM", "HARD"].indexOf(b.difficulty ?? "")
            : sort === "Nearest Deadline"
              ? (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999")
              : sort === "Recently Updated"
                ? b.updatedAt.localeCompare(a.updatedAt)
                : b.assignedAt.localeCompare(a.assignedAt),
        ),
    [tasks, sort, tab, user?.userId],
  );
  const taskPage: PageResponse<TaskView> | undefined =
    createdEnabled && assignedEnabled
      ? createdQuery.data || assignedQuery.data
        ? {
            content: filtered,
            page,
            size: pageSize * 2,
            totalElements:
              (createdQuery.data?.totalElements ?? 0) + (assignedQuery.data?.totalElements ?? 0),
            totalPages: Math.max(
              createdQuery.data?.totalPages ?? 0,
              assignedQuery.data?.totalPages ?? 0,
            ),
            first: page === 0,
            last:
              page + 1 >=
              Math.max(createdQuery.data?.totalPages ?? 0, assignedQuery.data?.totalPages ?? 0),
            hasNext:
              page + 1 <
              Math.max(createdQuery.data?.totalPages ?? 0, assignedQuery.data?.totalPages ?? 0),
            hasPrevious: page > 0,
          }
        : undefined
      : createdEnabled
        ? createdQuery.data
          ? { ...createdQuery.data, content: filtered }
          : undefined
        : assignedQuery.data
          ? { ...assignedQuery.data, content: filtered }
          : undefined;
  const errorText = actionError;
  const resetError = () => setActionError("");
  const invalidateTasks = async () => {
    setPage(0);
    await Promise.all([
      client.invalidateQueries({ queryKey: practiceTaskQueryKey }),
      client.invalidateQueries({ queryKey: practiceTaskDashboardQueryKey }),
      client.invalidateQueries({ queryKey: practiceTaskActivityQueryKey }),
    ]);
  };
  const mutationOptions = {
    onError: (error: unknown) =>
      setActionError(errorMessage(error, "The request could not be completed.")),
    onSuccess: async () => {
      setActionError("");
      await invalidateTasks();
    },
  };
  const createMutation = useMutation({
    mutationFn: (request: TaskCreateRequest) => createPracticeTask(request),
    ...mutationOptions,
    onSuccess: async () => {
      setFormOpen(false);
      setFormTask(null);
      setNotice("Practice task assigned.");
      await invalidateTasks();
    },
  });
  const updateMutation = useMutation({
    mutationFn: async ({
      task,
      request,
      resources,
    }: {
      task: TaskView;
      request: TaskUpdateRequest;
      resources: TaskResourceRequest[];
    }) => {
      const updated = await updatePracticeTask(task.taskId, request);
      for (let index = 0; index < Math.min(task.resources.length, resources.length); index++) {
        const existing = task.resources[index];
        const next = resources[index];
        if (existing && next) await updateTaskResource(task.taskId, existing.resourceId, next);
      }
      for (const resource of resources.slice(task.resources.length))
        await addTaskResource(task.taskId, resource);
      for (const resource of task.resources.slice(resources.length))
        await deleteTaskResource(task.taskId, resource.resourceId);
      return updated;
    },
    ...mutationOptions,
    onSuccess: async () => {
      setFormOpen(false);
      setDetails(null);
      setFormTask(null);
      setNotice("Task updated.");
      await invalidateTasks();
    },
  });
  const cancelMutation = useMutation({
    mutationFn: (taskId: number) => cancelPracticeTask(taskId),
    ...mutationOptions,
    onSuccess: async () => {
      setCancelTask(null);
      setDetails(null);
      setNotice("Task cancelled.");
      await invalidateTasks();
    },
  });
  const submitMutation = useMutation({
    mutationFn: ({ taskId, request }: { taskId: number; request: TaskSubmissionRequest }) =>
      submitPracticeTask(taskId, request),
    ...mutationOptions,
    onSuccess: async (_data, variables) => {
      setSubmission(null);
      setNotice("Work submitted for review.");
      await invalidateTasks();
      await client.invalidateQueries({
        queryKey: [...practiceTaskQueryKey, variables.taskId, "submissions"],
      });
    },
  });
  const reviewMutation = useMutation({
    mutationFn: ({
      taskId,
      submissionId,
      request,
    }: {
      taskId: number;
      submissionId: number;
      request: {
        decision: "APPROVED" | "REVISION_REQUESTED";
        reviewComments: string | null;
        score: number | null;
      };
    }) => reviewTaskSubmission(taskId, submissionId, request),
    ...mutationOptions,
    onSuccess: async (_data, variables) => {
      setReview(null);
      setDetails(null);
      setNotice(
        variables.request.decision === "APPROVED"
          ? "Submission approved; task completed."
          : "Revision requested.",
      );
      await invalidateTasks();
      await client.invalidateQueries({
        queryKey: [...practiceTaskQueryKey, variables.taskId, "submissions"],
      });
    },
  });
  const clearFilters = () => {
    setPage(0);
    setQuery("");
    setDifficulty("All difficulties");
    setStatus("All statuses");
    setTab("All Tasks");
  };
  const createdTotal = createdQuery.data?.totalElements ?? 0;
  const assignedTotal = assignedQuery.data?.totalElements ?? 0;
  const completed =
    (statusCounts[0]?.data?.totalElements ?? 0) + (statusCounts[1]?.data?.totalElements ?? 0);
  const pending = statusCounts
    .slice(2)
    .reduce((sum, result) => sum + (result.data?.totalElements ?? 0), 0);
  const loading = createdQuery.isLoading || assignedQuery.isLoading;
  const loadError = createdQuery.isError || assignedQuery.isError;
  const formBusy = createMutation.isPending || updateMutation.isPending;
  const submissionBusy = submitMutation.isPending;
  const reviewBusy = reviewMutation.isPending;
  const openCreate = () => {
    resetError();
    setFormTask(null);
    setFormOpen(true);
  };
  const saveTask = (
    request: TaskCreateRequest | TaskUpdateRequest,
    resources: TaskResourceRequest[],
  ) => {
    resetError();
    if (formTask)
      updateMutation.mutate({ task: formTask, request: request as TaskUpdateRequest, resources });
    else createMutation.mutate(request as TaskCreateRequest);
  };
  const openResourceManager = (task: TaskView) => {
    resetError();
    setResourceTask(task);
    setResourceTitle("");
    setResourceUrl("");
    setResourceError("");
  };
  const addResource = () => {
    if (!resourceUrl.trim() || !validHttpUrl(resourceUrl.trim())) {
      setResourceError("Enter a valid http:// or https:// link.");
      return;
    }
    addTaskResource(resourceTask!.taskId, {
      resourceTitle: resourceTitle.trim() || null,
      resourceUrl: resourceUrl.trim(),
      resourceType: null,
    })
      .then(async (resource) => {
        setResourceTask((current) =>
          current ? { ...current, resources: [...current.resources, resource] } : current,
        );
        setDetails((current) =>
          current?.taskId === resource.taskId
            ? { ...current, resources: [...current.resources, resource] }
            : current,
        );
        setResourceTitle("");
        setResourceUrl("");
        setResourceError("");
        await invalidateTasks();
        setNotice("Resource added.");
      })
      .catch((error: unknown) =>
        setResourceError(errorMessage(error, "Resource could not be added.")),
      );
  };
  const removeResource = (task: TaskView, resourceId: number) => {
    deleteTaskResource(task.taskId, resourceId)
      .then(async () => {
        setResourceTask((current) =>
          current?.taskId === task.taskId
            ? {
                ...current,
                resources: current.resources.filter(
                  (resource) => resource.resourceId !== resourceId,
                ),
              }
            : current,
        );
        setDetails((current) =>
          current?.taskId === task.taskId
            ? {
                ...current,
                resources: current.resources.filter(
                  (resource) => resource.resourceId !== resourceId,
                ),
              }
            : current,
        );
        await invalidateTasks();
        setNotice("Resource removed.");
      })
      .catch((error: unknown) =>
        setResourceError(errorMessage(error, "Resource could not be removed.")),
      );
  };
  const actionPending =
    cancelMutation.isPending ||
    updateMutation.isPending ||
    submitMutation.isPending ||
    reviewMutation.isPending;

  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeLabel="Practice Tasks"
      />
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
                  <span /> Learn by doing
                </span>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Practice Tasks
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                  Practice your skills, complete challenges and grow with every task.
                </p>
              </div>
            </div>
            <Button onClick={openCreate}>
              <Plus size={16} />
              <span className="hidden sm:inline">Create New Task</span>
            </Button>
          </header>
          {actionError && !formOpen && !submission && !review && !resourceTask && !cancelTask ? (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
            >
              {actionError}
            </p>
          ) : null}
          {connectionsQuery.isError || skillsQuery.isError ? (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
            >
              {connectionsQuery.isError ? "Accepted connections could not be loaded. " : ""}
              {skillsQuery.isError ? "Your registered skills could not be loaded." : ""}
            </p>
          ) : null}
          <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat
              label="Total tasks"
              value={loading ? "…" : loadError ? "—" : tasks.length}
              detail="Tasks in the selected view"
            />
            <Stat
              label="Tasks assigned"
              value={loading ? "…" : loadError ? "—" : created.length}
              detail="Created for peers"
            />
            <Stat
              label="Tasks received"
              value={loading ? "…" : loadError ? "—" : assigned.length}
              detail="From connections"
            />
            <Stat
              label="Tasks completed"
              value={loading ? "…" : loadError ? "—" : completed}
              detail="Approved by partners"
            />
            <Stat
              label="Pending submissions"
              value={loading ? "…" : loadError ? "—" : pending}
              detail="Keep the momentum"
            />
          </section>
          <section className="mt-8 rounded-2xl border border-border/70 bg-surface/25 p-4 sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex gap-1 overflow-x-auto">
                {taskTabs.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setPage(0);
                      setTab(item);
                      if (
                        status !== "All statuses" &&
                        ["In Progress", "Submitted", "Completed", "Overdue"].includes(item)
                      )
                        setStatus("All statuses");
                    }}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-[11px] font-bold ${tab === item ? "bg-cyan text-background" : "text-muted-foreground hover:bg-cyan/8 hover:text-foreground"}`}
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
                <option>Recently Assigned</option>
                <option>Nearest Deadline</option>
                <option>Recently Updated</option>
                <option>Difficulty Level</option>
              </select>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative sm:col-span-2">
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
                  placeholder="Search task title, student or User ID..."
                  className="h-10 w-full rounded-lg border border-border bg-background/45 pl-9 pr-3 text-xs outline-none focus:border-cyan/50"
                />
              </div>
              <Select
                value={difficulty}
                onChange={(value) => {
                  setPage(0);
                  setDifficulty(value);
                }}
                options={[
                  { value: "All difficulties", label: "All difficulties" },
                  { value: "Easy", label: "Easy" },
                  { value: "Medium", label: "Medium" },
                  { value: "Hard", label: "Hard" },
                ]}
              />
              <Select
                value={status}
                onChange={(value) => {
                  setPage(0);
                  setStatus(value);
                }}
                options={[
                  "All statuses",
                  "Assigned",
                  "In Progress",
                  "Submitted",
                  "Revision Requested",
                  "Completed",
                  "Overdue",
                  "Cancelled",
                ].map((value) => ({ value, label: value }))}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Filter size={13} className="text-cyan" />
                {taskPage?.totalElements ?? 0} tasks found
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-bold text-cyan hover:underline"
              >
                Clear Filters
              </button>
            </div>
          </section>
          {loading ? (
            <div className="mt-5 rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
              Loading your practice tasks…
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-destructive/30 p-10 text-center text-sm text-destructive"
            >
              Practice tasks could not be loaded. Please refresh and try again.
            </div>
          ) : filtered.length ? (
            <section className="mt-5 grid gap-4 md:grid-cols-2">
              {filtered.map((task) => (
                <TaskCard
                  key={task.taskId}
                  task={task}
                  currentUserId={user?.userId ?? -1}
                  onDetails={() => {
                    resetError();
                    setDetails(task);
                  }}
                  onSubmit={() => {
                    resetError();
                    setSubmission(task);
                  }}
                  onReview={(submission) => {
                    resetError();
                    setReview({ task, submission });
                  }}
                  onEdit={() => {
                    resetError();
                    setFormTask(task);
                    setFormOpen(true);
                  }}
                  onCancel={() => {
                    resetError();
                    setCancelTask(task);
                  }}
                />
              ))}
            </section>
          ) : (
            <div className="mt-5 rounded-xl border border-dashed border-border p-12 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-cyan/10 text-cyan">
                <CheckCircle2 size={21} />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold">
                {(taskPage?.totalElements ?? 0) > 0
                  ? "No tasks on this page"
                  : "No practice tasks match these filters"}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {(taskPage?.totalElements ?? 0) > 0
                  ? "Choose another page to view more tasks."
                  : "Try a different status, difficulty or search."}
              </p>
              {(taskPage?.totalElements ?? 0) > 0 ? (
                <Button variant="outline" className="mt-4" onClick={clearFilters}>
                  Clear Filters
                </Button>
              ) : null}
            </div>
          )}
          {!loading && !loadError ? (
            <PaginationControls result={taskPage} onPageChange={setPage} className="mt-5" />
          ) : null}
        </div>
      </main>
      {formOpen ? (
        <TaskFormModal
          task={formTask}
          peers={peers}
          skills={skillsQuery.data ?? []}
          peersLoading={connectionsQuery.isLoading}
          skillsLoading={skillsQuery.isLoading}
          peersError={connectionsQuery.isError}
          skillsError={skillsQuery.isError}
          onClose={() => {
            setFormOpen(false);
            resetError();
          }}
          onSave={saveTask}
          busy={formBusy}
          submitError={errorText}
        />
      ) : null}
      {details ? (
        <DetailsModal
          task={details}
          currentUserId={user?.userId ?? -1}
          onClose={() => setDetails(null)}
          onSubmit={() => {
            setDetails(null);
            setSubmission(details);
          }}
          onReview={(selected) => {
            setReview({ task: details, submission: selected });
            setDetails(null);
          }}
          onEdit={() => {
            setFormTask(details);
            setDetails(null);
            setFormOpen(true);
          }}
          onCancel={() => {
            setCancelTask(details);
            setDetails(null);
          }}
          onManageResources={() => openResourceManager(details)}
          busy={actionPending}
          error={actionError}
        />
      ) : null}
      {submission ? (
        <SubmissionModal
          task={submission}
          onClose={() => {
            setSubmission(null);
            resetError();
          }}
          busy={submissionBusy}
          error={actionError}
          onSubmit={(request) => submitMutation.mutate({ taskId: submission.taskId, request })}
        />
      ) : null}
      {review ? (
        <ReviewModal
          task={review.task}
          submission={review.submission}
          onClose={() => {
            setReview(null);
            resetError();
          }}
          busy={reviewBusy}
          error={actionError}
          onReview={(request) =>
            reviewMutation.mutate({
              taskId: review.task.taskId,
              submissionId: review.submission.submissionId,
              request,
            })
          }
        />
      ) : null}
      {cancelTask ? (
        <Modal title="Cancel practice task?" onClose={() => setCancelTask(null)}>
          <p className="text-sm text-muted-foreground">
            “{cancelTask.title}” will be cancelled for {cancelTask.assignee.fullName}.
          </p>
          {actionError ? (
            <p role="alert" className="mt-3 text-xs text-destructive">
              {actionError}
            </p>
          ) : null}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelTask(null)}>
              Keep task
            </Button>
            <Button
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(cancelTask.taskId)}
            >
              {cancelMutation.isPending ? "Cancelling…" : "Cancel task"}
            </Button>
          </div>
        </Modal>
      ) : null}
      {resourceTask ? (
        <Modal title="Manage task resources" onClose={() => setResourceTask(null)}>
          <div className="grid gap-2">
            {resourceTask.resources.map((resource) => (
              <div
                key={resource.resourceId}
                className="flex items-center gap-2 rounded-lg border border-border p-3 text-xs"
              >
                <a
                  href={resource.resourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate text-cyan"
                >
                  {resource.resourceTitle || resource.resourceUrl}
                </a>
                <button
                  type="button"
                  aria-label="Remove resource"
                  onClick={() => removeResource(resourceTask, resource.resourceId)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3">
            <Field label="Resource title">
              <input
                value={resourceTitle}
                onChange={(event) => setResourceTitle(event.target.value)}
                className="field-input"
              />
            </Field>
            <Field label="Resource URL">
              <input
                value={resourceUrl}
                onChange={(event) => setResourceUrl(event.target.value)}
                className="field-input"
                placeholder="https://…"
              />
            </Field>
          </div>
          {resourceError ? (
            <p role="alert" className="mt-3 text-xs text-destructive">
              {resourceError}
            </p>
          ) : null}
          <div className="mt-4 flex justify-end">
            <Button onClick={addResource}>
              <Plus size={14} /> Add resource
            </Button>
          </div>
        </Modal>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[70] rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs font-bold shadow-2xl"
        >
          {notice}
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: number | string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface/45 p-4">
      <strong className="font-display text-2xl">{value}</strong>
      <span className="mt-1 block text-[10px] font-bold text-foreground">{label}</span>
      <span className="mt-1 block text-[9px] text-muted-foreground">{detail}</span>
    </div>
  );
}
