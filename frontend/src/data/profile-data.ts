export type TeachingSkill = {
  id: string;
  name: string;
  skillId?: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  category: string;
};

export type LearningSkill = {
  id: string;
  name: string;
  skillId?: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  category: string;
};

export type ProfileState = {
  name: string;
  userId: string;
  bio: string;
  college: string;
  department: string;
  year: string;
  location: string;
  interests: string;
  goals: string;
  learningStyle: string;
  portfolio: string;
  linkedin: string;
  github: string;
  mode: "Online" | "Offline" | "Both" | "";
  days: string[];
  timeSlots: string[];
  duration: string;
  platform: string;
  profileImageUrl: string;
  teachingSkills: TeachingSkill[];
  learningSkills: LearningSkill[];
};

export const weekDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const timeSlotOptions = [
  "9:00 AM - 11:00 AM",
  "2:00 PM - 4:00 PM",
  "6:00 PM - 8:00 PM",
  "8:00 PM - 10:00 PM",
];
export const platformOptions = ["Google Meet", "Discord", "Microsoft Teams", "WhatsApp"];
