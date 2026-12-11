export type FeedbackTone = "cyan" | "violet" | "magenta" | "amber";

export type FeedbackCategories = {
  knowledge: number;
  communication: number;
  experience: number;
  punctuality: number;
  cooperation: number;
};

export type FeedbackRecord = {
  id: string;
  sessionId: number;
  reviewer: {
    name: string;
    userId: string;
    initials: string;
    tone: FeedbackTone;
    profileImageUrl?: string | null;
  };
  recipient: {
    name: string;
    userId: string;
    initials: string;
    tone: FeedbackTone;
    profileImageUrl?: string | null;
  };
  skill: string;
  experience: "Learning" | "Teaching";
  session: string;
  sessionDate: string;
  submitted: string;
  createdAt: string;
  written: string | null;
  overallRating: number;
  categories: FeedbackCategories;
};
