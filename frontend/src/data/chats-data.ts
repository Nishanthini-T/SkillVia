export type ChatTone = "cyan" | "violet" | "magenta" | "amber";

export type ChatMessage = {
  id: number;
  senderId: number;
  senderName: string;
  text: string;
  sentAt: string;
  deleted: boolean;
};

export type ChatConversation = {
  id: number;
  peerId: number;
  name: string;
  userId: string;
  initials: string;
  tone: ChatTone;
  profileImageUrl?: string | null;
  pinned: boolean;
  unread: number;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  messages: ChatMessage[];
};

export type ChatConnection = {
  userId: number;
  userCode: string;
  fullName: string;
  profileImageUrl?: string | null;
};
