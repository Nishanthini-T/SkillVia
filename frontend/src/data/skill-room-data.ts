export type SkillLevel = "Beginner" | "Intermediate" | "Advanced";
export type SkillCategory = string;
export type LearningMode = "Learning" | "Teaching" | "Both";

export type RoomStudent = {
  id: number;
  userCode: string;
  name: string;
  initials: string;
  tone: "cyan" | "violet" | "magenta" | "amber";
  profileImageUrl: string | null;
  bio: string | null;
  college: string | null;
  department: string | null;
  year: string | null;
  location: string | null;
  interests: string | null;
  learningGoals: string | null;
  preferredLearningStyle: string | null;
  teaches: string[];
  learns: string[];
};

export const roomModes: LearningMode[] = ["Learning", "Teaching", "Both"];
