import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";

type Preference = "learn" | "teach" | "both";

type FormInputProps = {
  id: string;
  label: string;
  placeholder: string;
  icon: ReactNode;
  type?: string;
  autoComplete?: string;
  minLength?: number;
  maxLength?: number;
};

const preferences = [
  { id: "learn", title: "Learn", description: "I want to learn new skills", icon: BookOpen },
  { id: "teach", title: "Teach", description: "I want to share my skills", icon: Sparkles },
  { id: "both", title: "Both", description: "I want to learn and teach", icon: UsersRound },
] as const;

export function FormInput({
  id,
  label,
  placeholder,
  icon,
  type = "text",
  autoComplete,
}: FormInputProps) {
  return (
    <div className="register-field">
      <Label htmlFor={id}>{label}</Label>
      <div className="register-input-wrap">
        <span className="register-input-icon" aria-hidden="true">
          {icon}
        </span>
        <Input
          id={id}
          name={id}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required
        />
      </div>
    </div>
  );
}

export function PasswordInput({
  id,
  label,
  placeholder,
  autoComplete,
  minLength,
  maxLength,
}: Omit<FormInputProps, "icon" | "type">) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="register-field">
      <Label htmlFor={id}>{label}</Label>
      <div className="register-input-wrap">
        <span className="register-input-icon" aria-hidden="true">
          <LockKeyhole size={17} />
        </span>
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          required
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
    </div>
  );
}

type LearningPreferenceCardProps = {
  id: Preference;
  title: string;
  description: string;
  icon: typeof BookOpen;
  selected: boolean;
  onSelect: (id: Preference) => void;
};

export function LearningPreferenceCard({
  id,
  title,
  description,
  icon: Icon,
  selected,
  onSelect,
}: LearningPreferenceCardProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn("preference-card", selected && "is-selected")}
      onClick={() => onSelect(id)}
      aria-pressed={selected}
    >
      <span className="preference-icon">
        <Icon size={20} />
      </span>
      <span className="preference-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span className="preference-radio" aria-hidden="true">
        <span />
      </span>
    </Button>
  );
}

export function BackgroundEffects() {
  return (
    <div className="register-effects" aria-hidden="true">
      <span className="register-halo register-halo-one" />
      <span className="register-halo register-halo-two" />
      <span className="register-line register-line-one" />
      <span className="register-line register-line-two" />
      <span className="register-node register-node-one" />
      <span className="register-node register-node-two" />
      <span className="register-node register-node-three" />
      <span className="register-shape" />
    </div>
  );
}

function RegisterBrand() {
  return (
    <Link to="/" className="register-brand" aria-label="SkillVia home">
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-orbit" />
        <UsersRound size={20} strokeWidth={1.8} />
      </span>
      <span>SkillVia</span>
    </Link>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [preference, setPreference] = useState<Preference>("both");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirm-password") ?? "");
    if (password.length < 12) {
      setMessage("Password must contain at least 12 characters.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setMessage("Password must be 72 UTF-8 bytes or fewer.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Password and confirmation do not match.");
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      await register({
        fullName: String(form.get("full-name") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        password,
        participationType: preference.toUpperCase() as "LEARN" | "TEACH" | "BOTH",
      });
      await navigate({ to: "/login" });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to create your account. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="register-page">
      <BackgroundEffects />
      <header className="register-header">
        <RegisterBrand />
      </header>

      <section className="register-stage" aria-labelledby="register-title">
        <div className="register-card">
          <Link to="/" className="back-home">
            <ArrowLeft size={15} /> Back to SkillVia
          </Link>
          <div className="register-heading">
            <span className="register-kicker">
              <Sparkles size={14} /> Join the network
            </span>
            <h1 id="register-title">Create your SkillVia account</h1>
            <p>Join a community where people learn, teach and grow together.</p>
          </div>

          <form onSubmit={handleSubmit} className="register-form">
            <div className="register-fields-grid">
              <FormInput
                id="full-name"
                label="Full Name"
                placeholder="Enter your full name"
                icon={<UserRound size={17} />}
                autoComplete="name"
              />
              <FormInput
                id="email"
                label="Email"
                placeholder="Enter your email"
                icon={<Mail size={17} />}
                type="email"
                autoComplete="email"
              />
              <PasswordInput
                id="password"
                label="Password"
                placeholder="Create a password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
              />
              <PasswordInput
                id="confirm-password"
                label="Confirm Password"
                placeholder="Confirm your password"
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
              />
            </div>

            <fieldset className="preference-fieldset">
              <legend>What do you want to do on SkillVia?</legend>
              <div className="preference-grid">
                {preferences.map((item) => (
                  <LearningPreferenceCard
                    key={item.id}
                    {...item}
                    selected={preference === item.id}
                    onSelect={setPreference}
                  />
                ))}
              </div>
            </fieldset>

            <Button type="submit" className="register-submit" disabled={submitting}>
              {submitting ? "Creating account..." : "Create Account"} <ArrowRight size={18} />
            </Button>
            <p className={cn("register-status", message && "is-visible")} aria-live="polite">
              {message || "Registration status"}
            </p>
          </form>

          <p className="register-login">
            Already have an account? <Link to="/login">Login</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
