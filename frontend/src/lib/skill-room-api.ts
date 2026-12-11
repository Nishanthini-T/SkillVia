import { apiRequest } from "@/lib/api";
import type { RoomStudent } from "@/data/skill-room-data";
import { connectionTone } from "@/lib/connection-api";

export type SkillRoomRecommendationDto = {
  userId: number;
  userCode: string;
  fullName: string;
  participationType: "LEARN" | "TEACH" | "BOTH";
  profileImageUrl: string | null;
  bio: string | null;
  college: string | null;
  department: string | null;
  studyYear: string | null;
  location: string | null;
  interests: string | null;
  learningGoals: string | null;
  preferredLearningStyle: string | null;
  skillsTheyCanTeach: string[];
  skillsTheyWantToLearn: string[];
};

export type SkillCatalogDto = {
  skillId: number;
  categoryId: number;
  categoryName: string;
  skillName: string;
  description: string | null;
};

export const skillRoomRecommendationsKey = ["skill-room", "recommendations"] as const;
export const skillCatalogKey = ["skills", "catalog"] as const;

export function getSkillRoomRecommendations(signal?: AbortSignal) {
  return apiRequest<SkillRoomRecommendationDto[]>(
    "/skill-rooms/recommendations",
    signal ? { signal } : {},
  );
}

export function getSkillCatalog(signal?: AbortSignal) {
  return apiRequest<SkillCatalogDto[]>("/skills", signal ? { signal } : {});
}

export function toRoomStudent(dto: SkillRoomRecommendationDto): RoomStudent {
  return {
    id: dto.userId,
    userCode: dto.userCode,
    name: dto.fullName,
    initials: dto.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
    tone: connectionTone(dto.userId),
    profileImageUrl: dto.profileImageUrl,
    bio: dto.bio,
    college: dto.college,
    department: dto.department,
    year: dto.studyYear,
    location: dto.location,
    interests: dto.interests,
    learningGoals: dto.learningGoals,
    preferredLearningStyle: dto.preferredLearningStyle,
    teaches: dto.skillsTheyCanTeach,
    learns: dto.skillsTheyWantToLearn,
  };
}

export function sendSkillRoomConnectionRequest(receiverUserId: number) {
  return apiRequest("/connections/requests", {
    method: "POST",
    body: JSON.stringify({ receiverUserId }),
  });
}
