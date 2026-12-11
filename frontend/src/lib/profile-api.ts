import { ApiError, apiRequest } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import type { ProfileState, TeachingSkill } from "@/data/profile-data";

export const CURRENT_PROFILE_QUERY_KEY = ["profile", "me"] as const;

export type ProfileDto = {
  profileId: number;
  userId: number;
  bio: string | null;
  college: string | null;
  department: string | null;
  year: string | null;
  location: string | null;
  interests: string | null;
  learningGoals: string | null;
  preferredLearningStyle: string | null;
  profileImageUrl: string | null;
};

export type ProfileLinkDto = {
  linkId: number;
  linkType: "PORTFOLIO" | "LINKEDIN" | "GITHUB" | "LEETCODE" | "HACKERRANK";
  url: string;
};

export type UserSkillDto = {
  userSkillId: number;
  skillId: number;
  skillName: string;
  categoryName: string;
  skillType: "LEARN" | "TEACH";
  proficiencyLevel: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  description: string | null;
  progressPercentage: number | null;
};

export type SkillDto = {
  skillId: number;
  categoryId: number;
  categoryName: string;
  skillName: string;
  description: string | null;
};

export type SkillCategoryDto = {
  categoryId: number;
  categoryName: string;
  description: string | null;
};

export type PreferencesDto = {
  learningMode: "ONLINE" | "OFFLINE" | "BOTH" | null;
  sessionDuration: number | null;
  communicationPlatform: string | null;
};

export type AvailabilityDto = {
  availabilityId: number;
  availableDay: string;
  startTime: string;
  endTime: string;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE";
};

export async function loadOptionalProfile(signal?: AbortSignal) {
  try {
    return await apiRequest<ProfileDto>("/profiles/me", signal ? { signal } : {});
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function useCurrentProfileQuery(enabled = true) {
  return useQuery({
    queryKey: CURRENT_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => loadOptionalProfile(signal),
    enabled,
  });
}

export function uploadProfilePhoto(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<ProfileDto>("/profiles/me/photo", { method: "POST", body: form });
}

export function removeProfilePhoto() {
  return apiRequest<void>("/profiles/me/photo", { method: "DELETE" });
}

export async function loadOptionalPreferences() {
  try {
    return await apiRequest<PreferencesDto>("/preferences/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function saveUserPreferences(preferences: PreferencesDto) {
  return apiRequest<PreferencesDto>("/preferences/me", {
    method: "PUT",
    body: JSON.stringify(preferences),
  });
}

export function emptyProfile(user: { fullName: string; userId: number } | null): ProfileState {
  return {
    name: user?.fullName ?? "",
    userId: user ? String(user.userId) : "",
    bio: "",
    college: "",
    department: "",
    year: "",
    location: "",
    interests: "",
    goals: "",
    learningStyle: "",
    portfolio: "",
    linkedin: "",
    github: "",
    mode: "",
    days: [],
    timeSlots: [],
    duration: "",
    platform: "",
    profileImageUrl: "",
    teachingSkills: [],
    learningSkills: [],
  };
}

export function composeProfile(
  user: { fullName: string; userId: number } | null,
  profile: ProfileDto | null | undefined,
  preferences: PreferencesDto | null | undefined,
  links: ProfileLinkDto[] | undefined,
  skills: UserSkillDto[] | undefined,
  availability: AvailabilityDto[] | undefined,
): ProfileState {
  const base = emptyProfile(user);
  const selectedLinks = links ?? [];
  const selectedSkills = skills ?? [];
  const activeAvailability = (availability ?? []).filter(
    (record) => record.availabilityStatus === "AVAILABLE",
  );
  const mode = preferences?.learningMode
    ? ((preferences.learningMode[0] +
        preferences.learningMode.slice(1).toLowerCase()) as ProfileState["mode"])
    : "";

  return {
    ...base,
    bio: profile?.bio ?? "",
    college: profile?.college ?? "",
    department: profile?.department ?? "",
    year: profile?.year ?? "",
    location: profile?.location ?? "",
    interests: profile?.interests ?? "",
    goals: profile?.learningGoals ?? "",
    learningStyle: profile?.preferredLearningStyle ?? "",
    profileImageUrl: profile?.profileImageUrl ?? "",
    portfolio: selectedLinks.find((link) => link.linkType === "PORTFOLIO")?.url ?? "",
    linkedin: selectedLinks.find((link) => link.linkType === "LINKEDIN")?.url ?? "",
    github: selectedLinks.find((link) => link.linkType === "GITHUB")?.url ?? "",
    mode,
    duration: preferences?.sessionDuration ? `${preferences.sessionDuration} minutes` : "",
    platform: preferences?.communicationPlatform ?? "",
    days: [...new Set(activeAvailability.map((record) => dayLabel(record.availableDay)))],
    timeSlots: [
      ...new Set(
        activeAvailability.map(
          (record) => `${clockLabel(record.startTime)} - ${clockLabel(record.endTime)}`,
        ),
      ),
    ],
    teachingSkills: selectedSkills
      .filter((skill) => skill.skillType === "TEACH")
      .map(toProfileSkill),
    learningSkills: selectedSkills
      .filter((skill) => skill.skillType === "LEARN")
      .map(toProfileSkill),
  };
}

export function toProfileSkill(skill: UserSkillDto): TeachingSkill {
  return {
    id: String(skill.userSkillId),
    skillId: skill.skillId,
    name: skill.skillName,
    level: (skill.proficiencyLevel[0] +
      skill.proficiencyLevel.slice(1).toLowerCase()) as TeachingSkill["level"],
    description: skill.description ?? "",
    category: skill.categoryName,
  };
}

function dayLabel(value: string) {
  const normalized = value.toLowerCase();
  return normalized[0]?.toUpperCase() + normalized.slice(1);
}

function clockLabel(value: string) {
  const [hourText = "0", minuteText = "00"] = value.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minuteText.slice(0, 2).padStart(2, "0")} ${suffix}`;
}

export function apiDay(value: string) {
  return value.toUpperCase();
}

export function apiTime(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match || !match[2] || !match[3]) throw new Error(`Invalid time slot: ${value}`);
  const hour12 = Number(match[1]);
  const hour24 = (hour12 % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(hour24).padStart(2, "0")}:${match[2]}:00`;
}

export function availabilityKey(day: string, startTime: string, endTime: string) {
  return `${day.toUpperCase()}|${startTime.slice(0, 5)}|${endTime.slice(0, 5)}`;
}
