import { apiRequest } from "@/lib/api";

export type ChatUserDto = {
  userId: number;
  userCode: string;
  fullName: string;
  profileImageUrl: string | null;
};
export type ConversationDto = {
  conversationId: number;
  otherParticipant: ChatUserDto;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  isPinned: boolean;
  updatedAt: string;
};
export type MessageDto = {
  messageId: number;
  conversationId: number;
  sender: ChatUserDto;
  messageText: string;
  sentAt: string;
  editedAt: string | null;
  isDeleted: boolean;
};
export type MessagePageDto = {
  content: MessageDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
};

export const chatQueryKeys = {
  conversations: ["conversations", "me"] as const,
  messages: (conversationId: number | null) =>
    ["conversations", "messages", conversationId] as const,
  activity: ["activity-events", "me"] as const,
};

export function getConversations(signal?: AbortSignal) {
  return apiRequest<ConversationDto[]>("/conversations", signal ? { signal } : {});
}

export function getMessages(conversationId: number, page: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ page: String(page), size: "30" });
  return apiRequest<MessagePageDto>(
    `/conversations/${conversationId}/messages?${query}`,
    signal ? { signal } : {},
  );
}

export function openConversation(otherUserId: number) {
  return apiRequest<ConversationDto>("/conversations", {
    method: "POST",
    body: JSON.stringify({ otherUserId }),
  });
}

export function sendChatMessage(conversationId: number, messageText: string) {
  return apiRequest<MessageDto>(`/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messageText }),
  });
}

export function markConversationRead(conversationId: number) {
  return apiRequest<void>(`/conversations/${conversationId}/read`, { method: "PUT" });
}

export function pinConversation(conversationId: number, pinned: boolean) {
  return apiRequest<void>(`/conversations/${conversationId}/${pinned ? "pin" : "unpin"}`, {
    method: "PUT",
  });
}
