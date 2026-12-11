import { apiRequest } from "@/lib/api";
import {
  fetchAllPages,
  LOOKUP_PAGE_SIZE,
  pageQuery,
  type PageParams,
  type PageResponse,
} from "@/lib/pagination";

export const practiceTaskQueryKey = ["practice-tasks", "me"] as const;
export const practiceTaskActivityQueryKey = ["activity-events", "me"] as const;
export const practiceTaskDashboardQueryKey = ["practice-tasks", "me", "assigned"] as const;

export type TaskUserDto = {
  userId: number;
  userCode: string;
  fullName: string;
  profileImageUrl: string | null;
};
export type TaskSkillDto = { skillId: number; skillName: string };
export type TaskResourceDto = {
  resourceId: number;
  taskId: number;
  resourceTitle: string | null;
  resourceUrl: string;
  resourceType: string | null;
  createdAt: string;
};
export type PracticeTaskDto = {
  taskId: number;
  creator: TaskUserDto;
  assignee: TaskUserDto;
  skill: TaskSkillDto;
  title: string;
  description: string | null;
  learningObjectives: string | null;
  difficulty: "EASY" | "MEDIUM" | "HARD" | null;
  assignedAt: string;
  dueAt: string | null;
  status:
    | "ASSIGNED"
    | "IN_PROGRESS"
    | "SUBMITTED"
    | "REVISION_REQUESTED"
    | "COMPLETED"
    | "OVERDUE"
    | "CANCELLED";
  createdAt: string;
  updatedAt: string;
  resources: TaskResourceDto[];
};
export type TaskResourceRequest = {
  resourceTitle: string | null;
  resourceUrl: string;
  resourceType: string | null;
};
export type TaskCreateRequest = {
  assigneeId: number;
  skillId: number;
  title: string;
  description: string | null;
  learningObjectives: string | null;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  dueAt: string | null;
  resources: TaskResourceRequest[];
};
export type TaskUpdateRequest = Omit<TaskCreateRequest, "assigneeId" | "skillId" | "resources">;
export type TaskSubmissionDto = {
  submissionId: number;
  taskId: number;
  user: TaskUserDto;
  attemptNumber: number;
  submissionText: string | null;
  workUrl: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  additionalComments: string | null;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REVISION_REQUESTED";
  submittedAt: string;
  reviewer: TaskUserDto | null;
  reviewComments: string | null;
  score: number | null;
  reviewedAt: string | null;
};
export type TaskSubmissionRequest = {
  submissionText: string | null;
  workUrl: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  additionalComments: string | null;
};
export type TaskReviewRequest = {
  decision: "APPROVED" | "REVISION_REQUESTED";
  reviewComments: string | null;
  score: number | null;
};

export function getPracticeTasks(
  role: "assigned" | "created",
  params: PageParams & { status?: string; difficulty?: string },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  query.set("role", role);
  if (params.status) query.set("status", params.status);
  if (params.difficulty) query.set("difficulty", params.difficulty);
  return apiRequest<PageResponse<PracticeTaskDto>>(
    `/practice-tasks/me?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function getAllPracticeTasks(role: "assigned" | "created", signal?: AbortSignal) {
  return fetchAllPages((page) => getPracticeTasks(role, { page, size: LOOKUP_PAGE_SIZE }, signal));
}
export function createPracticeTask(request: TaskCreateRequest) {
  return apiRequest<PracticeTaskDto>("/practice-tasks", {
    method: "POST",
    body: JSON.stringify(request),
  });
}
export function updatePracticeTask(taskId: number, request: TaskUpdateRequest) {
  return apiRequest<PracticeTaskDto>(`/practice-tasks/${taskId}`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}
export function cancelPracticeTask(taskId: number) {
  return apiRequest<PracticeTaskDto>(`/practice-tasks/${taskId}/cancel`, { method: "PUT" });
}
export function addTaskResource(taskId: number, request: TaskResourceRequest) {
  return apiRequest<TaskResourceDto>(`/practice-tasks/${taskId}/resources`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}
export function updateTaskResource(
  taskId: number,
  resourceId: number,
  request: TaskResourceRequest,
) {
  return apiRequest<TaskResourceDto>(`/practice-tasks/${taskId}/resources/${resourceId}`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}
export function deleteTaskResource(taskId: number, resourceId: number) {
  return apiRequest<void>(`/practice-tasks/${taskId}/resources/${resourceId}`, {
    method: "DELETE",
  });
}
export function submitPracticeTask(taskId: number, request: TaskSubmissionRequest) {
  return apiRequest<TaskSubmissionDto>(`/practice-tasks/${taskId}/submissions`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}
export function getTaskSubmissions(taskId: number, signal?: AbortSignal) {
  return apiRequest<TaskSubmissionDto[]>(
    `/practice-tasks/${taskId}/submissions`,
    signal ? { signal } : {},
  );
}
export function reviewTaskSubmission(
  taskId: number,
  submissionId: number,
  request: TaskReviewRequest,
) {
  return apiRequest<TaskSubmissionDto>(
    `/practice-tasks/${taskId}/submissions/${submissionId}/review`,
    { method: "PUT", body: JSON.stringify(request) },
  );
}
