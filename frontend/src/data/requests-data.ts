export type RequestStatus = "Pending" | "Accepted" | "Declined" | "Cancelled";
export type RequestTone = "cyan" | "violet" | "magenta" | "amber";
export type ConnectionRequest = {
  id: string;
  direction: "Received" | "Sent";
  status: RequestStatus;
  student: {
    name: string;
    userId: string;
    initials: string;
    tone: RequestTone;
    profileImageUrl?: string | null;
    college: string;
    department: string;
    year: string;
    bio: string;
    teaches: string[];
    learns: string[];
    categories: string[];
    rating: number | null;
    availability: string;
    preferences: string;
    portfolio: string;
  };
  reason: string;
  date: string;
};
