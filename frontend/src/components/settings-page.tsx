import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  RotateCcw,
  Save,
  Sun,
  UserRound,
  X,
} from "lucide-react";

import { Sidebar } from "@/components/home-dashboard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { applyTheme, getStoredTheme, type AppTheme } from "@/lib/theme";
import {
  loadOptionalPreferences,
  saveUserPreferences,
  useCurrentProfileQuery,
  type PreferencesDto,
} from "@/lib/profile-api";

type LearningMode = Exclude<PreferencesDto["learningMode"], null>;
type SettingsState = {
  learningMode: LearningMode;
  sessionDuration: number;
  communicationPlatform: string;
};

const PREFERENCES_QUERY_KEY = ["preferences", "me"] as const;
const COMMUNICATION_PLATFORMS = ["Google Meet", "Microsoft Teams", "Discord", "WhatsApp"] as const;
const DEFAULT_SETTINGS: SettingsState = {
  learningMode: "ONLINE",
  sessionDuration: 60,
  communicationPlatform: "",
};

function settingsFromPreferences(preferences: PreferencesDto | null): SettingsState {
  return {
    learningMode: preferences?.learningMode ?? DEFAULT_SETTINGS.learningMode,
    sessionDuration: preferences?.sessionDuration ?? DEFAULT_SETTINGS.sessionDuration,
    communicationPlatform: preferences?.communicationPlatform ?? "",
  };
}

function messageFromError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-surface/45 p-5 shadow-[0_16px_42px_color-mix(in_oklab,var(--background)_18%,transparent)] sm:p-6">
      <div className="flex items-start gap-3 border-b border-border/60 pb-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan/10 text-cyan">
          <Icon size={17} />
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="pt-5">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-lg border border-cyan/30 bg-popover px-4 py-3 text-xs shadow-xl">
      <Check size={15} className="text-cyan" />
      {message}
      <button
        onClick={onClose}
        className="ml-2 text-muted-foreground"
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
}

function LogoutModal({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border/80 bg-popover p-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-cyan/10 text-cyan">
            <LogOut size={18} />
          </span>
          <h2 className="font-display text-lg font-semibold">Log out of SkillVia?</h2>
        </div>
        <p className="mt-4 text-xs leading-6 text-muted-foreground">
          You will be returned to the sign-in page. Saved account preferences will remain in your
          account.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Log Out</Button>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();
  const profileQuery = useCurrentProfileQuery(Boolean(user));
  const preferencesQuery = useQuery({
    queryKey: PREFERENCES_QUERY_KEY,
    queryFn: () => loadOptionalPreferences(),
    enabled: Boolean(user),
    staleTime: 60_000,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<AppTheme>("dark");
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [notice, setNotice] = useState("");
  const [logoutOpen, setLogoutOpen] = useState(false);
  const preferencesInitialized = useRef(false);

  useEffect(() => {
    setTheme(getStoredTheme());
    const sync = (event: Event) => setTheme((event as CustomEvent<AppTheme>).detail);
    window.addEventListener("skillvia-theme-change", sync);
    return () => window.removeEventListener("skillvia-theme-change", sync);
  }, []);

  useEffect(() => {
    if (preferencesQuery.isSuccess && !preferencesInitialized.current) {
      const initial = settingsFromPreferences(preferencesQuery.data);
      setSettings(initial);
      setSaved(initial);
      preferencesInitialized.current = true;
    }
  }, [preferencesQuery.data, preferencesQuery.isSuccess]);

  const saveMutation = useMutation({
    mutationFn: (draft: SettingsState) =>
      saveUserPreferences({
        learningMode: draft.learningMode,
        sessionDuration: draft.sessionDuration,
        communicationPlatform: draft.communicationPlatform.trim() || null,
      }),
    onSuccess: (response) => {
      const persisted = settingsFromPreferences(response);
      queryClient.setQueryData(PREFERENCES_QUERY_KEY, response);
      setSettings(persisted);
      setSaved(persisted);
      setNotice("Preferences saved to your account.");
    },
  });

  const update = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));
  const chooseTheme = (value: AppTheme) => {
    setTheme(value);
    applyTheme(value);
  };
  const cancel = () => {
    setSettings(saved);
    saveMutation.reset();
    setNotice("Unsaved preference changes discarded.");
  };
  const reset = () => {
    setSettings(DEFAULT_SETTINGS);
    saveMutation.reset();
    setNotice("Default preferences selected. Save changes to apply them.");
  };
  const save = () => saveMutation.mutate(settings);
  return (
    <div className="dashboard-page min-h-screen bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} activeLabel="Settings" />
      <main className="min-h-screen lg:pl-[268px]">
        <div className="mx-auto max-w-[1160px] px-4 py-5 sm:px-6 lg:px-10 lg:py-7">
          <header className="flex items-start gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="mt-1 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </Button>
            <div>
              <span className="eyebrow">
                <span /> Workspace preferences
              </span>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Settings
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Manage your account preferences and application experience.
              </p>
            </div>
          </header>

          <div className="mt-8 grid gap-5">
            <Section
              icon={Sun}
              title="Appearance"
              description="Choose the look that feels right for your learning space."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <ThemeCard
                  icon={Sun}
                  title="Light"
                  description="A bright and clean appearance."
                  selected={theme === "light"}
                  onClick={() => chooseTheme("light")}
                />
                <ThemeCard
                  icon={Moon}
                  title="Dark"
                  description="A comfortable appearance for low-light environments."
                  selected={theme === "dark"}
                  onClick={() => chooseTheme("dark")}
                />
              </div>
            </Section>

            <Section
              icon={UserRound}
              title="Account Preferences"
              description="Your registered account and profile information."
            >
              {profileQuery.isError ? (
                <p role="alert" className="mb-4 text-xs text-destructive">
                  Profile information could not be loaded: {messageFromError(profileQuery.error)}
                </p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <ReadOnlyField label="Display name" value={user?.fullName} loading={!user} />
                <ReadOnlyField label="Email address" value={user?.email} loading={!user} />
                <ReadOnlyField
                  label="User ID"
                  value={user ? String(user.userId) : undefined}
                  loading={!user}
                />
                <ReadOnlyField
                  label="Participation type"
                  value={user?.participationType}
                  loading={!user}
                />
                <ReadOnlyField
                  label="College / institution"
                  value={profileQuery.data?.college}
                  loading={profileQuery.isLoading}
                />
                <ReadOnlyField
                  label="Department"
                  value={profileQuery.data?.department}
                  loading={profileQuery.isLoading}
                />
                <ReadOnlyField
                  label="Academic year"
                  value={profileQuery.data?.year}
                  loading={profileQuery.isLoading}
                />
                <ReadOnlyField
                  label="Location"
                  value={profileQuery.data?.location}
                  loading={profileQuery.isLoading}
                />
                <label className="grid gap-2 text-[10px] font-bold uppercase tracking-[.1em] text-muted-foreground sm:col-span-2">
                  About
                  <textarea
                    value={profileQuery.data?.bio ?? ""}
                    readOnly
                    rows={3}
                    placeholder={profileQuery.isLoading ? "Loading profile…" : "Not provided"}
                    className="field-input resize-y normal-case"
                  />
                </label>
              </div>
            </Section>

            <Section
              icon={UserRound}
              title="Learning Preferences"
              description="Choose how you prefer to learn with other SkillVia members."
            >
              {preferencesQuery.isLoading ? (
                <p className="mb-4 text-xs text-muted-foreground">Loading saved preferences…</p>
              ) : null}
              {preferencesQuery.isError ? (
                <p role="alert" className="mb-4 text-xs text-destructive">
                  Preferences could not be loaded: {messageFromError(preferencesQuery.error)}
                </p>
              ) : null}
              <div className="grid gap-4 sm:max-w-xl">
                <Field label="Preferred learning mode">
                  <select
                    value={settings.learningMode}
                    onChange={(event) => update("learningMode", event.target.value as LearningMode)}
                    className="field-input"
                  >
                    <option value="ONLINE">Online</option>
                    <option value="OFFLINE">Offline</option>
                    <option value="BOTH">Online and offline</option>
                  </select>
                </Field>
              </div>
            </Section>

            <Section
              icon={MessageSquare}
              title="Session Preferences"
              description="Set your preferred session duration and communication platform."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Preferred session duration">
                  <select
                    value={settings.sessionDuration}
                    onChange={(event) => update("sessionDuration", Number(event.target.value))}
                    className="field-input"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                  </select>
                </Field>
                <Field label="Preferred communication platform">
                  <select
                    value={settings.communicationPlatform}
                    onChange={(event) => update("communicationPlatform", event.target.value)}
                    className="field-input"
                  >
                    <option value="">No preference</option>
                    {settings.communicationPlatform &&
                    !COMMUNICATION_PLATFORMS.includes(
                      settings.communicationPlatform as (typeof COMMUNICATION_PLATFORMS)[number],
                    ) ? (
                      <option value={settings.communicationPlatform}>
                        {settings.communicationPlatform}
                      </option>
                    ) : null}
                    {COMMUNICATION_PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {platform}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Section>

            <Section
              icon={LogOut}
              title="Security"
              description="Password changes are not available through the current account API."
            >
              <p className="rounded-lg border border-border/60 bg-background/25 p-4 text-xs leading-5 text-muted-foreground">
                Password management is currently unavailable in Settings. No changes will be
                reported as saved.
              </p>
            </Section>

            <Section
              icon={LogOut}
              title="Account Actions"
              description="Manage your signed-in session."
            >
              <Button variant="outline" onClick={() => setLogoutOpen(true)}>
                <LogOut size={15} />
                Log Out
              </Button>
            </Section>

            {saveMutation.isError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
              >
                Preferences could not be saved: {messageFromError(saveMutation.error)}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface/35 p-4">
              <button
                onClick={reset}
                disabled={!preferencesInitialized.current || saveMutation.isPending}
                className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-cyan disabled:opacity-50"
              >
                <RotateCcw size={14} />
                Reset to defaults
              </button>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={cancel} disabled={saveMutation.isPending}>
                  Cancel
                </Button>
                <Button
                  onClick={save}
                  disabled={
                    !preferencesInitialized.current ||
                    preferencesQuery.isError ||
                    saveMutation.isPending
                  }
                >
                  {saveMutation.isPending ? (
                    "Saving…"
                  ) : (
                    <>
                      <Save size={15} />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
      {logoutOpen ? (
        <LogoutModal
          onClose={() => setLogoutOpen(false)}
          onConfirm={() => {
            setLogoutOpen(false);
            logout();
            void navigate({ to: "/" });
          }}
        />
      ) : null}
      {notice ? <Toast message={notice} onClose={() => setNotice("")} /> : null}
    </div>
  );
}

function ReadOnlyField({
  label,
  value,
  loading = false,
}: {
  label: string;
  value: string | null | undefined;
  loading?: boolean;
}) {
  return (
    <Field label={label}>
      <input
        value={value ?? ""}
        placeholder={loading ? "Loading…" : "Not provided"}
        readOnly
        className="field-input opacity-70"
      />
    </Field>
  );
}

function ThemeCard({
  icon: Icon,
  title,
  description,
  selected,
  onClick,
}: {
  icon: typeof Sun;
  title: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${selected ? "border-cyan/55 bg-cyan/8 shadow-[0_0_22px_color-mix(in_oklab,var(--cyan)_10%,transparent)]" : "border-border/70 bg-background/20 hover:border-cyan/30"}`}
    >
      <span
        className={`grid h-10 w-10 place-items-center rounded-lg ${selected ? "bg-cyan text-background" : "bg-muted text-muted-foreground"}`}
      >
        <Icon size={18} />
      </span>
      <span className="flex-1">
        <strong className="block text-sm">{title}</strong>
        <span className="mt-1 block text-[10px] text-muted-foreground">{description}</span>
      </span>
      {selected ? <Check className="text-cyan" size={17} /> : null}
    </button>
  );
}
