import { apiRequest } from "@/lib/api";
import {
  fetchAllPages,
  LOOKUP_PAGE_SIZE,
  pageQuery,
  type PageParams,
  type PageResponse,
} from "@/lib/pagination";
import type { Connection, ConnectionTone } from "@/data/connections-data";
import type { ConnectionRequest, RequestStatus } from "@/data/requests-data";

export type ConnectionUserDto = {
  userId: number;
  userCode: string;
  fullName: string;
  email: string;
  participationType: "LEARN" | "TEACH" | "BOTH";
  profileImageUrl: string | null;
};

export type ConnectionDto = {
  connectionId: number;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "REMOVED";
  requestMessage: string | null;
  requestedAt: string;
  respondedAt: string | null;
  connectedAt: string | null;
  sender: ConnectionUserDto;
  receiver: ConnectionUserDto;
};

export type PeerSkillDto = {
  skillId: number;
  skillName: string;
  categoryName: string;
  proficiencyLevel: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  description: string | null;
};

export type PeerProfileDto = {
  userId: number;
  userCode: string;
  fullName: string;
  participationType: "LEARN" | "TEACH" | "BOTH";
  bio: string | null;
  college: string | null;
  department: string | null;
  year: string | null;
  location: string | null;
  interests: string | null;
  learningGoals: string | null;
  preferredLearningStyle: string | null;
  profileImageUrl: string | null;
  teachingSkills: PeerSkillDto[];
  learningSkills: PeerSkillDto[];
  preferences: {
    learningMode: "ONLINE" | "OFFLINE" | "BOTH" | null;
    sessionDuration: number | null;
    communicationPlatform: string | null;
  } | null;
  publicLinks: {
    linkType: "PORTFOLIO" | "LINKEDIN" | "GITHUB" | "LEETCODE" | "HACKERRANK";
    url: string;
  }[];
};

export const connectionQueryKeys = {
  accepted: ["connections", "accepted"] as const,
  received: ["connection-requests", "received"] as const,
  sent: ["connection-requests", "sent"] as const,
};

export const connectionStatsQueryKey = ["profile-statistics", "connections"] as const;

export function getAcceptedConnections(signal?: AbortSignal) {
  return fetchAllPages((page) =>
    getAcceptedConnectionsPage({ page, size: LOOKUP_PAGE_SIZE }, signal),
  );
}

export function getAcceptedConnectionsPage(
  params: PageParams & {
    status?: string;
    college?: string;
    department?: string;
    category?: string;
    skill?: string;
    availability?: string;
    minimumRating?: string;
  },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (params.status) query.set("status", params.status);
  if (params.college) query.set("college", params.college);
  if (params.department) query.set("department", params.department);
  if (params.category) query.set("category", params.category);
  if (params.skill) query.set("skill", params.skill);
  if (params.availability) query.set("availability", params.availability);
  if (params.minimumRating) query.set("minimumRating", params.minimumRating);
  return apiRequest<PageResponse<ConnectionDto>>(
    `/connections?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export type ConnectionFilterOptions = {
  categories: string[];
  skills: string[];
  colleges: string[];
  departments: string[];
  availability: string[];
  minimumRatings: string[];
};

export function getAcceptedConnectionFilterOptions(signal?: AbortSignal) {
  return apiRequest<ConnectionFilterOptions>(
    "/connections/filter-options",
    signal ? { signal } : {},
  );
}

export function getPeerProfile(userId: number, signal?: AbortSignal) {
  return apiRequest<PeerProfileDto>(`/profiles/peers/${userId}`, signal ? { signal } : {});
}

export function getReceivedConnectionRequests(signal?: AbortSignal) {
  return fetchAllPages((page) =>
    getReceivedConnectionRequestsPage({ page, size: LOOKUP_PAGE_SIZE }, signal),
  );
}

export function getReceivedConnectionRequestsPage(
  params: PageParams & { status?: string },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (params.status) query.set("status", params.status);
  return apiRequest<PageResponse<ConnectionDto>>(
    `/connections/requests/received?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function getSentConnectionRequests(signal?: AbortSignal) {
  return fetchAllPages((page) =>
    getSentConnectionRequestsPage({ page, size: LOOKUP_PAGE_SIZE }, signal),
  );
}

export function getSentConnectionRequestsPage(
  params: PageParams & { status?: string },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams(pageQuery(params));
  if (params.status) query.set("status", params.status);
  return apiRequest<PageResponse<ConnectionDto>>(
    `/connections/requests/sent?${query.toString()}`,
    signal ? { signal } : {},
  );
}

export function connectionTone(userId: number): ConnectionTone {
  const tones: ConnectionTone[] = ["cyan", "violet", "magenta", "amber"];
  return tones[Math.abs(userId) % tones.length] ?? "cyan";
}

export function toConnection(dto: ConnectionDto, currentUserId: number): Connection {
  const peer = dto.sender.userId === currentUserId ? dto.receiver : dto.sender;
  return {
    id: String(dto.connectionId),
    peerId: peer.userId,
    name: peer.fullName,
    userId: peer.userCode,
    initials: peer.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name[0])
      .join("")
      .toUpperCase(),
    tone: connectionTone(peer.userId),
    profileImageUrl: peer.profileImageUrl,
    college: "",
    department: "",
    year: "",
    bio: "",
    teaches: [],
    learns: [],
    date: dto.connectedAt ?? dto.requestedAt,
    rating: null,
    availability: "",
    mode: "Connection",
    online: null,
    portfolio: "",
    links: [],
    preferences: "",
  };
}

function requestStatus(status: ConnectionDto["status"]): RequestStatus {
  if (status === "ACCEPTED") return "Accepted";
  if (status === "DECLINED" || status === "REMOVED") return "Declined";
  if (status === "CANCELLED") return "Cancelled";
  return "Pending";
}

export function toConnectionRequest(
  dto: ConnectionDto,
  direction: "Received" | "Sent",
): ConnectionRequest {
  const peer = direction === "Received" ? dto.sender : dto.receiver;
  return {
    id: String(dto.connectionId),
    direction,
    status: requestStatus(dto.status),
    student: {
      name: peer.fullName,
      userId: peer.userCode,
      initials: peer.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((name) => name[0])
        .join("")
        .toUpperCase(),
      tone: connectionTone(peer.userId),
      profileImageUrl: peer.profileImageUrl,
      college: "",
      department: "",
      year: "",
      bio: "",
      teaches: [],
      learns: [],
      categories: [],
      rating: null,
      availability: "",
      preferences: "",
      portfolio: "",
    },
    reason: dto.requestMessage ?? "",
    date: dto.requestedAt,
  };
}

export async function acceptConnectionRequest(connectionId: number) {
  return apiRequest<ConnectionDto>(`/connections/requests/${connectionId}/accept`, {
    method: "PUT",
  });
}

export async function rejectConnectionRequest(connectionId: number) {
  return apiRequest<ConnectionDto>(`/connections/requests/${connectionId}/reject`, {
    method: "PUT",
  });
}

export async function cancelConnectionRequest(connectionId: number) {
  return apiRequest<void>(`/connections/requests/${connectionId}`, { method: "DELETE" });
}

export async function removeConnection(connectionId: number) {
  return apiRequest<void>(`/connections/${connectionId}`, { method: "DELETE" });
}
