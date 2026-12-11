import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  Clock3,
  Edit3,
  ExternalLink,
  Github,
  Globe2,
  GraduationCap,
  Link2,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sidebar } from "@/components/home-dashboard";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  apiDay,
  apiTime,
  availabilityKey,
  composeProfile,
  loadOptionalPreferences,
  removeProfilePhoto,
  uploadProfilePhoto,
  useCurrentProfileQuery,
  type AvailabilityDto,
  type ProfileLinkDto,
  type SkillCategoryDto,
  type SkillDto,
  type UserSkillDto,
} from "@/lib/profile-api";
import {
  platformOptions,
  timeSlotOptions,
  type LearningSkill,
  type ProfileState,
  type TeachingSkill,
  weekDays,
} from "@/data/profile-data";

function ProfileSection({
  kicker,
  title,
  icon: Icon,
  action,
  children,
  className = "",
}: {
  kicker: string;
  title: string;
  icon: typeof UserRound;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-border bg-surface/55 p-5 shadow-[0_16px_42px_color-mix(in_oklab,var(--background)_30%,transparent)] sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="eyebrow">
            <span /> {kicker}
          </span>
          <h2 className="mt-2 font-display text-xl font-semibold tracking-tight sm:text-2xl">
            {title}
          </h2>
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan/10 text-cyan">
          <Icon size={17} />
        </span>
      </div>
      {children}
      {action}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const common =
    "mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-cyan/55 focus:ring-2 focus:ring-cyan/10";
  return (
    <label className="block">
      <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        {label}
      </span>
      {multiline ? (
        <textarea
          rows={4}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={`${common} resize-y leading-6`}
        />
      ) : (
        <input
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={common}
        />
      )}
    </label>
  );
}

function Readout({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof GraduationCap;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/20 p-3">
      <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
        <Icon size={14} className="text-cyan" /> {label}
      </div>
      <p className="mt-2 text-xs font-semibold leading-5">{value || "Not added yet"}</p>
    </div>
  );
}

function SkillCard({
  skill,
  editable,
  onRemove,
  onLevelChange,
}: {
  skill: TeachingSkill | LearningSkill;
  editable: boolean;
  onRemove: () => void;
  onLevelChange: (level: TeachingSkill["level"]) => void;
}) {
  return (
    <article className="group relative rounded-lg border border-border/75 bg-background/25 p-4 transition-colors hover:border-cyan/30">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[9px] font-extrabold uppercase tracking-[.1em] text-cyan">
            {skill.category}
          </span>
          <h3 className="mt-1 text-sm font-bold">{skill.name}</h3>
        </div>
        {editable ? (
          <button
            type="button"
            onClick={onRemove}
            className="text-muted-foreground opacity-70 transition-colors hover:text-magenta"
            aria-label={`Remove ${skill.name}`}
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </div>
      <p className="mt-3 min-h-10 text-[11px] leading-5 text-muted-foreground">
        {skill.description}
      </p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">Proficiency</span>
        {editable ? (
          <select
            value={skill.level}
            onChange={(event) => onLevelChange(event.target.value as TeachingSkill["level"])}
            className="rounded-md border border-border bg-background px-2 py-1 text-[10px] font-bold text-cyan outline-none"
          >
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </select>
        ) : (
          <span className="rounded-full bg-cyan/10 px-2 py-1 text-[10px] font-bold text-cyan">
            {skill.level}
          </span>
        )}
      </div>
    </article>
  );
}

function AddSkillPanel({
  type,
  onAdd,
  existing,
  catalog,
  categories,
}: {
  type: "teach" | "learn";
  onAdd: (skill: SkillDto) => void;
  existing: string[];
  catalog: SkillDto[];
  categories: SkillCategoryDto[];
}) {
  const choices = catalog.filter(({ skillName }) => !existing.includes(skillName));
  return (
    <div className="mt-4 rounded-lg border border-dashed border-cyan/30 bg-cyan/[.025] p-4">
      <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.08em] text-cyan">
        <Plus size={14} /> Add a {type === "teach" ? "teaching" : "learning"} skill
      </div>
      {choices.length ? (
        <div className="mt-3 grid gap-3">
          {categories.map((category) => {
            const groupedSkills = choices.filter(
              (skill) => skill.categoryId === category.categoryId,
            );
            if (!groupedSkills.length) return null;
            return (
              <div key={category.categoryId}>
                <span className="mb-2 block text-[9px] font-bold uppercase tracking-[.08em] text-muted-foreground">
                  {category.categoryName}
                </span>
                <div className="flex flex-wrap gap-2">
                  {groupedSkills.map((skill) => (
                    <button
                      type="button"
                      key={skill.skillId}
                      onClick={() => onAdd(skill)}
                      className="rounded-full border border-border bg-background/30 px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground transition-colors hover:border-cyan/45 hover:text-cyan"
                    >
                      {skill.skillName}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          No more skills are available in the catalogue.
        </p>
      )}
    </div>
  );
}

function ProfilePreview({ profile, onClose }: { profile: ProfileState; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-md">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan/25 bg-surface-strong p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="eyebrow">
              <span /> Public profile preview
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold">{profile.name}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {profile.userId} · {profile.department} · {profile.year}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-muted-foreground hover:bg-cyan/10 hover:text-cyan"
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </div>
        <p className="mt-6 text-sm leading-7 text-muted-foreground">{profile.bio}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-cyan">
              Can teach
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {profile.teachingSkills.map((skill) => (
                <span
                  key={skill.id}
                  className="rounded-full bg-cyan/10 px-3 py-1.5 text-xs font-bold text-cyan"
                >
                  {skill.name}
                </span>
              ))}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-magenta">
              Wants to learn
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {profile.learningSkills.map((skill) => (
                <span
                  key={skill.id}
                  className="rounded-full bg-magenta/10 px-3 py-1.5 text-xs font-bold text-magenta"
                >
                  {skill.name}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-7 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} className="text-cyan" /> {profile.location}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={14} className="text-cyan" /> {profile.duration} sessions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle size={14} className="text-cyan" /> {profile.platform}
          </span>
        </div>
        <button type="button" onClick={onClose} className="action-link action-primary mt-7 w-full">
          Close Preview
        </button>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user, isRestoring } = useAuth();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [draft, setDraft] = useState<ProfileState>(() =>
    composeProfile(null, null, null, [], [], []),
  );
  const [editing, setEditing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const profileQuery = useCurrentProfileQuery(Boolean(user) && !isRestoring);
  const linksQuery = useQuery({
    queryKey: ["profile", "links"],
    queryFn: () => apiRequest<ProfileLinkDto[]>("/profiles/me/links"),
  });
  const skillsQuery = useQuery({
    queryKey: ["user-skills", "me"],
    queryFn: () => apiRequest<UserSkillDto[]>("/user-skills/me"),
  });
  const preferencesQuery = useQuery({
    queryKey: ["preferences", "me"],
    queryFn: loadOptionalPreferences,
  });
  const availabilityQuery = useQuery({
    queryKey: ["availability", "me"],
    queryFn: () => apiRequest<AvailabilityDto[]>("/availability/me"),
  });
  const categoriesQuery = useQuery({
    queryKey: ["skills", "categories"],
    queryFn: () => apiRequest<SkillCategoryDto[]>("/skills/categories"),
  });
  const catalogueQuery = useQuery({
    queryKey: ["skills", "catalog"],
    queryFn: () => apiRequest<SkillDto[]>("/skills"),
  });
  const statisticsQuery = useQuery({
    queryKey: ["profile-statistics"],
    queryFn: () =>
      apiRequest<{
        totalConnections: number;
        completedExchanges: number;
        feedbackCount: number;
        averageRating: number | null;
      }>("/profiles/me/statistics"),
  });
  const profile = useMemo(
    () =>
      composeProfile(
        user,
        profileQuery.data,
        preferencesQuery.data,
        linksQuery.data,
        skillsQuery.data,
        availabilityQuery.data,
      ),
    [
      user,
      profileQuery.data,
      preferencesQuery.data,
      linksQuery.data,
      skillsQuery.data,
      availabilityQuery.data,
    ],
  );
  const catalogue = catalogueQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const availableTimeSlots = [...new Set([...timeSlotOptions, ...profile.timeSlots])];
  const userSkills = skillsQuery.data ?? [];
  const links = linksQuery.data ?? [];
  const availability = availabilityQuery.data ?? [];
  const canTeach = user?.participationType === "TEACH" || user?.participationType === "BOTH";
  const canLearn = user?.participationType === "LEARN" || user?.participationType === "BOTH";
  const pageLoading =
    isRestoring ||
    profileQuery.isLoading ||
    linksQuery.isLoading ||
    skillsQuery.isLoading ||
    preferencesQuery.isLoading ||
    availabilityQuery.isLoading ||
    categoriesQuery.isLoading ||
    catalogueQuery.isLoading;
  const pageError =
    profileQuery.error ??
    linksQuery.error ??
    skillsQuery.error ??
    preferencesQuery.error ??
    availabilityQuery.error ??
    categoriesQuery.error ??
    catalogueQuery.error;
  useEffect(() => {
    if (!editing) setDraft(profile);
  }, [profile, editing]);
  useEffect(
    () => () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    },
    [photoPreviewUrl],
  );
  const shown = editing ? draft : profile;
  const photoUrl =
    photoPreviewUrl ??
    (editing ? draft.profileImageUrl : profileQuery.data?.profileImageUrl) ??
    null;
  const profileCompletion = useMemo(() => {
    const completionItems = [
      profile.bio,
      profile.college,
      profile.department,
      profile.year,
      profile.location,
      profile.interests,
      profile.goals,
      profile.learningStyle,
      profile.teachingSkills.length,
      profile.learningSkills.length,
      profile.portfolio || profile.linkedin || profile.github,
    ];
    return Math.round(
      (completionItems.filter((item) => Boolean(item)).length / completionItems.length) * 100,
    );
  }, [profile]);
  const ratingAverage = statisticsQuery.data?.averageRating?.toFixed(1) ?? "—";
  const statistics = [
    { label: "Total connections", value: statisticsQuery.data?.totalConnections ?? "—" },
    {
      label: "Skills offered",
      value: skillsQuery.data?.filter((skill) => skill.skillType === "TEACH").length ?? "—",
    },
    {
      label: "Skills learning",
      value: skillsQuery.data?.filter((skill) => skill.skillType === "LEARN").length ?? "—",
    },
    { label: "Completed exchanges", value: statisticsQuery.data?.completedExchanges ?? "—" },
    { label: "Feedback rating", value: ratingAverage },
  ];

  const update = <Key extends keyof ProfileState>(key: Key, value: ProfileState[Key]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice(null);
  };
  const flash = (type: "success" | "error", text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3200);
  };
  const selectPhoto = (file: File | undefined) => {
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const allowedExtensions = /\.(jpe?g|png|webp)$/i;
    if (!allowedTypes.includes(file.type) && !allowedExtensions.test(file.name)) {
      flash("error", "Choose a JPG, JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      flash("error", "Image must be 5 MB or smaller.");
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setNotice(null);
  };
  const savePhoto = async () => {
    if (!photoFile) return;
    setUploadingPhoto(true);
    try {
      const updated = await uploadProfilePhoto(photoFile);
      queryClient.setQueryData(["profile", "me"], updated);
      setDraft((current) => ({ ...current, profileImageUrl: updated.profileImageUrl ?? "" }));
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
      await queryClient.invalidateQueries();
      flash("success", "Profile picture updated.");
    } catch (error) {
      flash("error", error instanceof Error ? error.message : "Unable to upload this picture.");
    } finally {
      setUploadingPhoto(false);
    }
  };
  const removePhoto = async () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setUploadingPhoto(true);
    try {
      await removeProfilePhoto();
      queryClient.setQueryData(["profile", "me"], (current: typeof profileQuery.data) =>
        current ? { ...current, profileImageUrl: null } : current,
      );
      setDraft((current) => ({ ...current, profileImageUrl: "" }));
      await queryClient.invalidateQueries();
      flash("success", "Profile picture removed.");
    } catch (error) {
      flash("error", error instanceof Error ? error.message : "Unable to remove this picture.");
    } finally {
      setUploadingPhoto(false);
    }
  };
  const beginEditing = () => {
    setDraft(profile);
    setEditing(true);
    setNotice(null);
  };
  const cancelEditing = () => {
    setDraft(profile);
    setEditing(false);
    setNotice(null);
  };
  const toggleArrayValue = (key: "days" | "timeSlots", value: string) =>
    update(
      key,
      shown[key].includes(value)
        ? shown[key].filter((item) => item !== value)
        : [...shown[key], value],
    );
  const addSkill = (type: "teach" | "learn", catalogItem: SkillDto) => {
    if ((type === "teach" && !canTeach) || (type === "learn" && !canLearn)) {
      flash("error", "Your participation type does not allow this skill role.");
      return;
    }
    if (type === "learn" && shown.learningSkills.length >= 3) {
      flash("error", "You can choose up to 3 learning skills.");
      return;
    }
    const skill = {
      id: `new-${catalogItem.skillId}`,
      skillId: catalogItem.skillId,
      name: catalogItem.skillName,
      level: "Beginner" as const,
      description: "",
      category: catalogItem.categoryName,
    };
    update(type === "teach" ? "teachingSkills" : "learningSkills", [
      ...(type === "teach" ? shown.teachingSkills : shown.learningSkills),
      skill,
    ]);
  };
  const removeSkill = (type: "teach" | "learn", id: string) =>
    update(
      type === "teach" ? "teachingSkills" : "learningSkills",
      (type === "teach" ? shown.teachingSkills : shown.learningSkills).filter(
        (skill) => skill.id !== id,
      ),
    );
  const changeSkillLevel = (type: "teach" | "learn", id: string, level: TeachingSkill["level"]) =>
    update(
      type === "teach" ? "teachingSkills" : "learningSkills",
      (type === "teach" ? shown.teachingSkills : shown.learningSkills).map((skill) =>
        skill.id === id ? { ...skill, level } : skill,
      ),
    );
  const saveChanges = async () => {
    const urls = [draft.portfolio, draft.linkedin, draft.github].filter(Boolean);
    if (
      urls.some((value) => {
        try {
          const url = new URL(value);
          return !["http:", "https:"].includes(url.protocol);
        } catch {
          return true;
        }
      })
    ) {
      flash("error", "Please use valid http:// or https:// URLs for your links.");
      return;
    }
    setSaving(true);
    try {
      const writes: Promise<unknown>[] = [
        apiRequest("/profiles/me", {
          method: "PUT",
          body: JSON.stringify({
            bio: draft.bio,
            college: draft.college,
            department: draft.department,
            year: draft.year,
            location: draft.location,
            interests: draft.interests,
            learningGoals: draft.goals,
            preferredLearningStyle: draft.learningStyle,
            profileImageUrl: draft.profileImageUrl.startsWith("data:")
              ? null
              : draft.profileImageUrl || null,
          }),
        }),
        saveLinks(draft, links),
        saveSkills(profile, draft, userSkills, catalogue),
      ];
      const availabilityChanged =
        draft.days.join("|") !== profile.days.join("|") ||
        draft.timeSlots.join("|") !== profile.timeSlots.join("|");
      if (availabilityChanged) writes.push(saveAvailability(draft, availability));
      if (
        draft.mode !== profile.mode ||
        draft.duration !== profile.duration ||
        draft.platform !== profile.platform
      ) {
        writes.push(
          apiRequest("/preferences/me", {
            method: "PUT",
            body: JSON.stringify({
              learningMode: draft.mode ? draft.mode.toUpperCase() : null,
              sessionDuration: draft.duration ? Number.parseInt(draft.duration, 10) : null,
              communicationPlatform: draft.platform || null,
            }),
          }),
        );
      }
      await Promise.all(writes);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profile", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["profile", "links"] }),
        queryClient.invalidateQueries({ queryKey: ["user-skills", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["preferences", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["availability", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["profile-statistics"] }),
      ]);
      setEditing(false);
      flash("success", "Profile changes saved.");
    } catch (error) {
      flash("error", error instanceof Error ? error.message : "Unable to save profile changes.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["profile", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["profile", "links"] }),
        queryClient.invalidateQueries({ queryKey: ["user-skills", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["preferences", "me"] }),
        queryClient.invalidateQueries({ queryKey: ["availability", "me"] }),
      ]);
    } finally {
      setSaving(false);
    }
  };

  async function saveLinks(next: ProfileState, existingLinks: ProfileLinkDto[]) {
    const managedLinks = [
      { type: "PORTFOLIO", value: next.portfolio },
      { type: "LINKEDIN", value: next.linkedin },
      { type: "GITHUB", value: next.github },
    ] as const;
    const actions = managedLinks.map(({ type, value }) => {
      const existingLink = existingLinks.find((link) => link.linkType === type);
      if (!value && existingLink) {
        return apiRequest<void>(`/profiles/me/links/${existingLink.linkId}`, { method: "DELETE" });
      }
      if (value && existingLink && existingLink.url !== value) {
        return apiRequest(`/profiles/me/links/${existingLink.linkId}`, {
          method: "PUT",
          body: JSON.stringify({ linkType: type, url: value }),
        });
      }
      if (value && !existingLink) {
        return apiRequest("/profiles/me/links", {
          method: "POST",
          body: JSON.stringify({ linkType: type, url: value }),
        });
      }
      return Promise.resolve();
    });
    await Promise.all(actions);
  }

  async function saveSkills(
    original: ProfileState,
    next: ProfileState,
    existingSkills: UserSkillDto[],
    skillCatalog: SkillDto[],
  ) {
    const desired = [
      ...next.teachingSkills.map((skill) => ({ ...skill, type: "TEACH" as const })),
      ...next.learningSkills.map((skill) => ({ ...skill, type: "LEARN" as const })),
    ];
    if (!canTeach && next.teachingSkills.length !== original.teachingSkills.length) {
      throw new Error("Your participation type does not allow teaching skills.");
    }
    if (!canLearn && next.learningSkills.length !== original.learningSkills.length) {
      throw new Error("Your participation type does not allow learning skills.");
    }
    if (next.learningSkills.length > 3) throw new Error("You can choose up to 3 learning skills.");
    const existingById = new Map(existingSkills.map((skill) => [String(skill.userSkillId), skill]));
    const desiredIds = new Set(desired.map((skill) => skill.id));
    const actions: Promise<unknown>[] = [];
    for (const existing of existingSkills) {
      if (!desiredIds.has(String(existing.userSkillId))) {
        actions.push(
          apiRequest<void>(`/user-skills/me/${existing.userSkillId}`, { method: "DELETE" }),
        );
      }
    }
    for (const skill of desired) {
      const existing = existingById.get(skill.id);
      if (existing) {
        const level = skill.level.toUpperCase();
        if (
          level !== existing.proficiencyLevel ||
          (skill.description ?? "") !== (existing.description ?? "")
        ) {
          actions.push(
            apiRequest(`/user-skills/me/${existing.userSkillId}`, {
              method: "PUT",
              body: JSON.stringify({ proficiencyLevel: level, description: skill.description }),
            }),
          );
        }
      } else {
        const catalogItem = skillCatalog.find((item) => item.skillId === skill.skillId);
        if (!catalogItem)
          throw new Error(`The skill “${skill.name}” is no longer in the catalogue.`);
        actions.push(
          apiRequest("/user-skills/me", {
            method: "POST",
            body: JSON.stringify({
              skillId: catalogItem.skillId,
              skillType: skill.type,
              proficiencyLevel: skill.level.toUpperCase(),
              description: skill.description || null,
            }),
          }),
        );
      }
    }
    await Promise.all(actions);
  }

  async function saveAvailability(next: ProfileState, existing: AvailabilityDto[]) {
    const desired = new Map<string, { day: string; startTime: string; endTime: string }>();
    for (const day of next.days) {
      for (const slot of next.timeSlots) {
        const [startLabel, endLabel] = slot.split(" - ");
        if (!startLabel || !endLabel) continue;
        const record = {
          day: apiDay(day),
          startTime: apiTime(startLabel),
          endTime: apiTime(endLabel),
        };
        desired.set(availabilityKey(record.day, record.startTime, record.endTime), record);
      }
    }
    const availableRecords = existing.filter((item) => item.availabilityStatus === "AVAILABLE");
    const existingByKey = new Map(
      availableRecords.map((item) => [
        availabilityKey(item.availableDay, item.startTime, item.endTime),
        item,
      ]),
    );
    const actions: Promise<unknown>[] = [];
    const exactlyMatched = new Set<number>();
    for (const [key, item] of existingByKey)
      if (desired.has(key)) exactlyMatched.add(item.availabilityId);
    const unmatchedExisting = availableRecords.filter(
      (item) => !exactlyMatched.has(item.availabilityId),
    );
    for (const [key, record] of desired) {
      if (!existingByKey.has(key)) {
        const matchIndex = unmatchedExisting.findIndex((item) => item.availableDay === record.day);
        const existingIndex = matchIndex >= 0 ? matchIndex : unmatchedExisting.length ? 0 : -1;
        if (existingIndex >= 0) {
          const [existing] = unmatchedExisting.splice(existingIndex, 1);
          if (existing) {
            actions.push(
              apiRequest(`/availability/me/${existing.availabilityId}`, {
                method: "PUT",
                body: JSON.stringify({
                  availableDay: record.day,
                  startTime: record.startTime,
                  endTime: record.endTime,
                  availabilityStatus: "AVAILABLE",
                }),
              }),
            );
          }
        } else {
          actions.push(
            apiRequest("/availability/me", {
              method: "POST",
              body: JSON.stringify({ ...record, availabilityStatus: "AVAILABLE" }),
            }),
          );
        }
      }
    }
    for (const item of unmatchedExisting) {
      actions.push(
        apiRequest<void>(`/availability/me/${item.availabilityId}`, { method: "DELETE" }),
      );
    }
    await Promise.all(actions);
  }

  return (
    <main id="profile" className="dashboard-page min-h-screen bg-background text-foreground">
      <div className="dashboard-ambient" aria-hidden="true">
        <span />
        <span />
        <i />
        <i />
      </div>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Profile" />
      <div className="relative min-h-screen lg:pl-[268px]">
        <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-5 sm:px-8 xl:px-10">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-cyan lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </Button>
            <div>
              <span className="hidden text-[10px] font-extrabold uppercase tracking-[.16em] text-cyan sm:block">
                Your workspace
              </span>
              <h1 className="font-display text-xl font-semibold">Profile</h1>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <label className="hidden h-10 w-[min(34vw,300px)] items-center gap-2 rounded-lg border border-border bg-surface/55 px-3 text-muted-foreground md:flex">
                <Search size={16} />
                <input
                  className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                  placeholder="Search skills, students..."
                />
              </label>
              <span className="relative grid h-8 w-8 place-items-center overflow-hidden rounded-full border border-magenta/45 bg-magenta/15 text-[10px] font-bold text-magenta">
                {shown.name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase() || "?"}
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : null}
              </span>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 sm:pt-10 xl:px-10">
          <section className="relative overflow-hidden rounded-2xl border border-cyan/20 bg-gradient-to-br from-violet/20 via-surface/70 to-magenta/10 p-6 shadow-[0_20px_60px_color-mix(in_oklab,var(--background)_40%,transparent)] sm:p-8">
            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="relative">
                  <div className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-full border-2 border-cyan/50 bg-gradient-to-br from-cyan/20 via-violet/30 to-magenta/20 font-display text-3xl font-semibold text-cyan shadow-[0_0_35px_color-mix(in_oklab,var(--cyan)_20%,transparent)]">
                    {shown.name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase() || "?"}
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  {editing ? (
                    <>
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className="sr-only"
                        aria-label="Choose a profile picture"
                        onChange={(event) => {
                          selectPhoto(event.currentTarget.files?.[0]);
                          event.currentTarget.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={uploadingPhoto}
                        className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border border-border bg-surface-strong text-cyan disabled:opacity-50"
                        aria-label="Change profile photo"
                      >
                        <Camera size={15} />
                      </button>
                    </>
                  ) : null}
                </div>
                {editing ? (
                  <div className="flex flex-wrap items-center gap-2 sm:max-w-64">
                    <p className="w-full text-[10px] text-muted-foreground">
                      JPG, PNG, or WebP · up to 5 MB
                    </p>
                    {photoFile ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => void savePhoto()}
                          disabled={uploadingPhoto}
                        >
                          {uploadingPhoto ? "Saving picture…" : "Save picture"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={uploadingPhoto}
                          onClick={() => {
                            if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
                            setPhotoFile(null);
                            setPhotoPreviewUrl(null);
                          }}
                        >
                          Cancel preview
                        </Button>
                      </>
                    ) : photoUrl ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void removePhoto()}
                        disabled={uploadingPhoto}
                      >
                        <Trash2 size={13} /> Remove picture
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <div>
                  <span className="eyebrow">
                    <span /> Your learning identity
                  </span>
                  <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                    {shown.name || "Your profile"}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">SkillVia ID: {shown.userId}</p>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                    {shown.bio}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap size={14} className="text-cyan" /> {shown.college}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} className="text-cyan" /> {shown.location}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  className="h-10 rounded-md border border-border text-xs"
                  onClick={() => setPreviewOpen(true)}
                >
                  <ExternalLink size={15} /> Preview Profile
                </Button>
                {!editing ? (
                  <Button
                    className="h-10 rounded-md text-xs"
                    onClick={beginEditing}
                    disabled={pageLoading || Boolean(pageError)}
                  >
                    <Edit3 size={15} /> Edit Profile
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="ghost"
                      className="h-10 rounded-md border border-border text-xs"
                      onClick={cancelEditing}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="h-10 rounded-md text-xs"
                      onClick={saveChanges}
                      disabled={saving || pageLoading || Boolean(pageError)}
                    >
                      <Save size={15} /> {saving ? "Saving..." : "Save Changes"}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </section>

          {pageLoading ? (
            <p
              role="status"
              className="mt-5 rounded-lg border border-border bg-surface/50 px-4 py-3 text-xs text-muted-foreground"
            >
              Loading your profile...
            </p>
          ) : null}
          {pageError ? (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-magenta/35 bg-surface/50 px-4 py-3 text-xs text-magenta"
            >
              {pageError instanceof Error ? pageError.message : "Unable to load profile data."}
            </p>
          ) : null}

          <div className="mt-5 grid gap-3 sm:grid-cols-5">
            {statistics.map(({ label, value }, index) => (
              <div key={label} className="rounded-xl border border-border bg-surface/50 p-4">
                <div className="flex items-center justify-between">
                  <strong className="font-display text-2xl">{value}</strong>
                  {index === 4 ? (
                    <Star size={15} className="text-[#f6ca74]" fill="currentColor" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_8px_var(--cyan)]" />
                  )}
                </div>
                <span className="mt-1 block text-[10px] text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>

          <section className="mt-10" aria-labelledby="completion-title">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="eyebrow">
                  <span /> Make a strong first impression
                </span>
                <h2 id="completion-title" className="mt-2 font-display text-xl font-semibold">
                  Profile completion
                </h2>
              </div>
              <strong className="font-display text-2xl text-cyan">{profileCompletion}%</strong>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-border/70">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-cyan via-violet to-magenta"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Complete your profile so the right peers can find you.
            </p>
          </section>

          <div className="mt-10 grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
            <div className="grid gap-5">
              <ProfileSection
                kicker="Your story"
                title="About me"
                icon={UserRound}
                action={
                  !editing ? (
                    <button
                      type="button"
                      onClick={beginEditing}
                      disabled={pageLoading || Boolean(pageError)}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-cyan"
                    >
                      <Edit3 size={14} /> Edit details
                    </button>
                  ) : null
                }
              >
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    {editing ? (
                      <Field
                        label="Personal introduction"
                        value={shown.bio}
                        onChange={(value) => update("bio", value)}
                        multiline
                      />
                    ) : (
                      <p className="text-sm leading-7 text-muted-foreground">{shown.bio}</p>
                    )}
                  </div>
                  {editing ? (
                    <>
                      <Field
                        label="College name"
                        value={shown.college}
                        onChange={(value) => update("college", value)}
                      />
                      <Field
                        label="Department & year"
                        value={`${shown.department} · ${shown.year}`}
                        onChange={(value) => {
                          const [department, year] = value.split(" · ");
                          update("department", department || "");
                          update("year", year || "");
                        }}
                      />
                      <Field
                        label="Location"
                        value={shown.location}
                        onChange={(value) => update("location", value)}
                      />
                      <Field
                        label="Preferred learning style"
                        value={shown.learningStyle}
                        onChange={(value) => update("learningStyle", value)}
                      />
                      <Field
                        label="Interests"
                        value={shown.interests}
                        onChange={(value) => update("interests", value)}
                        multiline
                      />
                      <Field
                        label="Learning goals"
                        value={shown.goals}
                        onChange={(value) => update("goals", value)}
                        multiline
                      />
                    </>
                  ) : (
                    <>
                      <Readout
                        label="Academic"
                        value={`${shown.department} · ${shown.year}`}
                        icon={GraduationCap}
                      />
                      <Readout label="Learning style" value={shown.learningStyle} icon={BookOpen} />
                      <Readout label="Interests" value={shown.interests} icon={Sparkles} />
                      <Readout label="Goals" value={shown.goals} icon={BriefcaseBusiness} />
                    </>
                  )}
                </div>
              </ProfileSection>

              <ProfileSection
                kicker="Share your strengths"
                title="Skills I can teach"
                icon={Sparkles}
              >
                <div className="mt-6 grid gap-3 md:grid-cols-3">
                  {shown.teachingSkills.map((skill) => (
                    <SkillCard
                      key={skill.id}
                      skill={skill}
                      editable={editing && Boolean(canTeach)}
                      onRemove={() => removeSkill("teach", skill.id)}
                      onLevelChange={(level) => changeSkillLevel("teach", skill.id, level)}
                    />
                  ))}
                  {!shown.teachingSkills.length ? (
                    <p className="text-xs text-muted-foreground">No teaching skills added yet.</p>
                  ) : null}
                </div>
                {editing && canTeach ? (
                  <AddSkillPanel
                    type="teach"
                    existing={shown.teachingSkills.map(({ name }) => name)}
                    onAdd={(skill) => addSkill("teach", skill)}
                    catalog={catalogue}
                    categories={categories}
                  />
                ) : null}
              </ProfileSection>

              <ProfileSection kicker="Keep growing" title="Skills I want to learn" icon={BookOpen}>
                <div className="mt-6 flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Choose up to 3 learning interests.
                  </p>
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-extrabold ${shown.learningSkills.length === 3 ? "bg-magenta/10 text-magenta" : "bg-cyan/10 text-cyan"}`}
                  >
                    {shown.learningSkills.length}/3 selected
                  </span>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  {shown.learningSkills.map((skill) => (
                    <SkillCard
                      key={skill.id}
                      skill={skill}
                      editable={editing && Boolean(canLearn)}
                      onRemove={() => removeSkill("learn", skill.id)}
                      onLevelChange={(level) => changeSkillLevel("learn", skill.id, level)}
                    />
                  ))}
                </div>
                {!shown.learningSkills.length ? (
                  <p className="mt-4 text-xs text-muted-foreground">
                    No learning skills added yet.
                  </p>
                ) : null}
                {editing && canLearn && shown.learningSkills.length < 3 ? (
                  <AddSkillPanel
                    type="learn"
                    existing={shown.learningSkills.map(({ name }) => name)}
                    onAdd={(skill) => addSkill("learn", skill)}
                    catalog={catalogue}
                    categories={categories}
                  />
                ) : null}
              </ProfileSection>

              <ProfileSection kicker="Professional identity" title="Links & portfolio" icon={Link2}>
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  {[
                    { label: "Portfolio", key: "portfolio" as const, icon: Globe2, required: true },
                    { label: "LinkedIn", key: "linkedin" as const, icon: Link2, required: false },
                    { label: "GitHub", key: "github" as const, icon: Github, required: false },
                  ].map(({ label, key, icon: Icon, required }) => (
                    <div
                      key={key}
                      className="rounded-lg border border-border/70 bg-background/20 p-4"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <Icon size={16} className="text-cyan" /> {label}
                        {required ? (
                          <span className="text-[9px] text-magenta">Required</span>
                        ) : null}
                      </div>
                      {editing ? (
                        <input
                          value={shown[key]}
                          onChange={(event) => update(key, event.target.value)}
                          placeholder={`https://${label.toLowerCase()}.com/your-name`}
                          className="mt-3 w-full border-b border-border bg-transparent pb-2 text-[11px] text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-cyan"
                        />
                      ) : shown[key] ? (
                        <a
                          href={shown[key]}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 flex items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-cyan"
                        >
                          {shown[key].replace(/^https?:\/\//, "")} <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="mt-3 block text-[11px] text-muted-foreground">
                          Not added yet
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </ProfileSection>
            </div>

            <div className="grid content-start gap-5">
              <ProfileSection
                kicker="Exchange setup"
                title="Learning preferences"
                icon={CalendarDays}
              >
                <div className="mt-6 grid gap-4">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                      Preferred mode
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(["Online", "Offline", "Both"] as const).map((mode) =>
                        editing ? (
                          <button
                            type="button"
                            key={mode}
                            onClick={() => update("mode", mode)}
                            className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${shown.mode === mode ? "border-cyan/45 bg-cyan/10 text-cyan" : "border-border text-muted-foreground"}`}
                          >
                            {mode}
                          </button>
                        ) : (
                          <span
                            key={mode}
                            className={`rounded-full border px-3 py-1.5 text-[10px] font-bold ${shown.mode === mode ? "border-cyan/45 bg-cyan/10 text-cyan" : "border-border text-muted-foreground/50"}`}
                          >
                            {mode}
                          </span>
                        ),
                      )}
                    </div>
                    {!editing && !shown.mode ? (
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        No learning mode set yet.
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                      Available days
                    </span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {weekDays.map((day) =>
                        editing ? (
                          <button
                            type="button"
                            key={day}
                            onClick={() => toggleArrayValue("days", day)}
                            className={`rounded-md border px-2 py-1.5 text-[10px] font-bold ${shown.days.includes(day) ? "border-cyan/45 bg-cyan/10 text-cyan" : "border-border text-muted-foreground"}`}
                          >
                            {day.slice(0, 3)}
                          </button>
                        ) : (
                          <span
                            key={day}
                            className={`rounded-md border px-2 py-1.5 text-[10px] font-bold ${shown.days.includes(day) ? "border-cyan/45 bg-cyan/10 text-cyan" : "hidden"}`}
                          >
                            {day.slice(0, 3)}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                      Preferred time slots
                    </span>
                    <div className="mt-2 grid gap-2">
                      {availableTimeSlots.map((slot) =>
                        editing ? (
                          <button
                            type="button"
                            key={slot}
                            onClick={() => toggleArrayValue("timeSlots", slot)}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-[10px] font-bold ${shown.timeSlots.includes(slot) ? "border-cyan/45 bg-cyan/10 text-cyan" : "border-border text-muted-foreground"}`}
                          >
                            {slot}
                            {shown.timeSlots.includes(slot) ? <Check size={13} /> : null}
                          </button>
                        ) : shown.timeSlots.includes(slot) ? (
                          <span
                            key={slot}
                            className="rounded-md border border-cyan/30 bg-cyan/8 px-3 py-2 text-[10px] font-bold text-cyan"
                          >
                            {slot}
                          </span>
                        ) : null,
                      )}
                    </div>
                    {!editing && !shown.timeSlots.length ? (
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        No availability added yet.
                      </p>
                    ) : null}
                  </div>
                  <label>
                    <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                      Session duration
                    </span>
                    {editing ? (
                      <select
                        value={shown.duration}
                        onChange={(event) => update("duration", event.target.value)}
                        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none focus:border-cyan"
                      >
                        <option value="">Select duration</option>
                        <option>30 minutes</option>
                        <option>45 minutes</option>
                        <option>60 minutes</option>
                        <option>90 minutes</option>
                      </select>
                    ) : (
                      <span className="mt-2 block text-xs font-semibold">
                        {shown.duration || "Not set yet"}
                      </span>
                    )}
                  </label>
                  <label>
                    <span className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
                      Communication platform
                    </span>
                    {editing ? (
                      <select
                        value={shown.platform}
                        onChange={(event) => update("platform", event.target.value)}
                        className="mt-2 w-full rounded-lg border border-border bg-background/35 px-3 py-2.5 text-xs outline-none focus:border-cyan"
                      >
                        <option value="">Select platform</option>
                        {platformOptions.map((platform) => (
                          <option key={platform}>{platform}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="mt-2 flex items-center gap-2 text-xs font-semibold">
                        <MessageCircle size={14} className="text-cyan" />{" "}
                        {shown.platform || "Not set yet"}
                      </span>
                    )}
                  </label>
                </div>
              </ProfileSection>
              <div className="rounded-xl border border-magenta/25 bg-gradient-to-br from-magenta/10 via-surface/60 to-violet/10 p-5">
                <div className="flex items-center gap-2 text-magenta">
                  <UsersRound size={17} />
                  <span className="text-[10px] font-extrabold uppercase tracking-[.12em]">
                    Your exchange profile
                  </span>
                </div>
                <h2 className="mt-3 font-display text-xl font-semibold">
                  Make it easy to find your next peer.
                </h2>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  A complete profile helps peers understand how you learn, teach and connect.
                </p>
                <Link
                  to="/connections"
                  className="mt-5 inline-flex items-center gap-2 text-xs font-extrabold text-cyan"
                >
                  View your connections <ChevronDown size={14} className="-rotate-90" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      {notice ? (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-bold shadow-2xl ${notice.type === "success" ? "border-cyan/30 bg-surface-strong text-foreground" : "border-magenta/40 bg-surface-strong text-magenta"}`}
        >
          {notice.type === "success" ? <Check size={16} /> : <X size={16} />} {notice.text}
        </div>
      ) : null}
      {previewOpen ? (
        <ProfilePreview profile={profile} onClose={() => setPreviewOpen(false)} />
      ) : null}
    </main>
  );
}
