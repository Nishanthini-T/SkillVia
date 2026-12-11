import { apiRequest } from "@/lib/api";
import {
  fetchAllPages,
  LOOKUP_PAGE_SIZE,
  pageQuery,
  type PageParams,
  type PageResponse,
} from "@/lib/pagination";

export type FeedbackDto = {
  feedbackId: number;
  sessionId: number;
  reviewer: { userId: number; userCode: string; fullName: string; profileImageUrl: string | null };
  reviewee: { userId: number; userCode: string; fullName: string; profileImageUrl: string | null };
  knowledgeRating: number;
  communicationRating: number;
  experienceRating: number;
  punctualityRating: number;
  cooperationRating: number;
  overallRating: number;
  comments: string | null;
  createdAt: string;
};
export type FeedbackStatisticsDto = {
  givenCount: number;
  receivedCount: number;
  averageRating: number | null;
  reviewedSessionIds: number[];
  givenSkills: string[];
  receivedSkills: string[];
  ratingCounts: { rating: number; count: number }[];
};

export type SubmitFeedbackRequest = {
  knowledgeRating: number;
  communicationRating: number;
  experienceRating: number;
  punctualityRating: number;
  cooperationRating: number;
  comments: string | null;
};

export const feedbackQueryKeys = {
  given: ["feedback", "given"] as const,
  received: ["feedback", "received"] as const,
  eligibleSessions: ["feedback", "eligible-sessions"] as const,
};

export function getGivenFeedback(signal?: AbortSignal) {
  return fetchAllPages((page) => getGivenFeedbackPage({ page, size: LOOKUP_PAGE_SIZE }, signal));
}

export function getGivenFeedbackPage(
  params: PageParams & { rating?: number; skill?: string; days?: number },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (params.rating) query.set("rating", String(params.rating));
  if (params.skill) query.set("skill", params.skill);
  if (params.days) query.set("days", String(params.days));
  return apiRequest<PageResponse<FeedbackDto>>(
    `/feedback/given?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function getReceivedFeedback(signal?: AbortSignal) {
  return fetchAllPages((page) => getReceivedFeedbackPage({ page, size: LOOKUP_PAGE_SIZE }, signal));
}

export function getReceivedFeedbackPage(
  params: PageParams & { rating?: number; skill?: string; days?: number },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (params.rating) query.set("rating", String(params.rating));
  if (params.skill) query.set("skill", params.skill);
  if (params.days) query.set("days", String(params.days));
  return apiRequest<PageResponse<FeedbackDto>>(
    `/feedback/received?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function getFeedbackStatistics(signal?: AbortSignal) {
  return apiRequest<FeedbackStatisticsDto>("/feedback/statistics", signal ? { signal } : {});
}

export function submitSessionFeedback(sessionId: number, request: SubmitFeedbackRequest) {
  return apiRequest<FeedbackDto>(`/exchange-sessions/${sessionId}/feedback`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}
