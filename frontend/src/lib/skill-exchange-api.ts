import { apiRequest } from "@/lib/api";
import {
  fetchAllPages,
  LOOKUP_PAGE_SIZE,
  pageQuery,
  type PageParams,
  type PageResponse,
} from "@/lib/pagination";

export const exchangeSessionQueryKey = ["exchange-sessions", "me"] as const;
export const exchangeConnectionQueryKey = ["connections", "accepted"] as const;
export const exchangeUserSkillsQueryKey = ["user-skills", "me"] as const;
export const exchangeActivityQueryKey = ["activity-events", "me"] as const;

export type ExchangeSessionDto = {
  sessionId: number;
  organizer: { userId: number; userCode: string; fullName: string; profileImageUrl: string | null };
  participant: {
    userId: number;
    userCode: string;
    fullName: string;
    profileImageUrl: string | null;
  };
  skill: { skillId: number; skillName: string };
  exchangeType: "LEARNING" | "TEACHING";
  title: string;
  description: string | null;
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  meetingPlatform: string | null;
  meetingLink: string | null;
  contactInformation: string | null;
  status: "SCHEDULED" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "RESCHEDULED";
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type SessionTopicDto = {
  topicId: number;
  sessionId: number;
  topicName: string;
  displayOrder: number;
};
export type SessionTopicRequest = { topicName: string; displayOrder: number };

export type CreateSessionRequest = {
  participantId: number;
  skillId: number;
  exchangeType: "LEARNING" | "TEACHING";
  title: string;
  description: string | null;
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  meetingPlatform: string | null;
  meetingLink: string | null;
  contactInformation: string | null;
  topics: SessionTopicRequest[];
};

export type UpdateSessionRequest = Omit<CreateSessionRequest, "participantId" | "topics">;

export function getExchangeSessions(period: "upcoming" | "past", signal?: AbortSignal) {
  return fetchAllPages((page) =>
    apiRequest<PageResponse<ExchangeSessionDto>>(
      `/exchange-sessions/me?period=${period}&${pageQuery({ page, size: LOOKUP_PAGE_SIZE })}`,
      signal ? { signal } : {},
    ),
  );
}

export function getExchangeSessionsPage(
  period: "upcoming" | "past" | undefined,
  params: PageParams & { status?: string; exchangeType?: "LEARNING" | "TEACHING" },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (period) query.set("period", period);
  if (params.status) query.set("status", params.status);
  if (params.exchangeType) query.set("exchangeType", params.exchangeType);
  return apiRequest<PageResponse<ExchangeSessionDto>>(
    `/exchange-sessions/me?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function createExchangeSession(request: CreateSessionRequest) {
  return apiRequest<ExchangeSessionDto>("/exchange-sessions", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function updateExchangeSession(sessionId: number, request: UpdateSessionRequest) {
  return apiRequest<ExchangeSessionDto>(`/exchange-sessions/${sessionId}`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export function cancelExchangeSession(sessionId: number) {
  return apiRequest<ExchangeSessionDto>(`/exchange-sessions/${sessionId}/cancel`, {
    method: "PUT",
  });
}

export function completeExchangeSession(sessionId: number) {
  return apiRequest<ExchangeSessionDto>(`/exchange-sessions/${sessionId}/complete`, {
    method: "PUT",
  });
}

export function getSessionTopics(sessionId: number) {
  return apiRequest<SessionTopicDto[]>(`/exchange-sessions/${sessionId}/topics`);
}

export function addSessionTopic(sessionId: number, request: SessionTopicRequest) {
  return apiRequest<SessionTopicDto>(`/exchange-sessions/${sessionId}/topics`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function updateSessionTopic(
  sessionId: number,
  topicId: number,
  request: SessionTopicRequest,
) {
  return apiRequest<SessionTopicDto>(`/exchange-sessions/${sessionId}/topics/${topicId}`, {
    method: "PUT",
    body: JSON.stringify(request),
  });
}

export function deleteSessionTopic(sessionId: number, topicId: number) {
  return apiRequest<void>(`/exchange-sessions/${sessionId}/topics/${topicId}`, {
    method: "DELETE",
  });
}
