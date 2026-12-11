export type ExchangeType = "Learning" | "Teaching";
export type SessionStatus =
  "Scheduled" | "Confirmed" | "In Progress" | "Completed" | "Cancelled" | "Rescheduled";
export type ExchangeSession = {
  id: string;
  title: string;
  skill: string;
  description: string;
  topics: string[];
  type: ExchangeType;
  status: SessionStatus;
  date: string;
  time: string;
  duration: string;
  platform: string;
  meetingLink: string;
  peerId: string;
  peerName: string;
  peerInitials: string;
  peerTone: "cyan" | "violet" | "magenta" | "amber";
  peerProfileImageUrl?: string | null;
  organizer: "self" | "peer";
  createdAt: string;
};
export const exchangePlatforms = ["Google Meet", "Microsoft Teams", "Discord", "WhatsApp"];
export const exchangeDurations = ["30 minutes", "45 minutes", "60 minutes", "90 minutes"];
