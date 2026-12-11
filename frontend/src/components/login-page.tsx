import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, Sparkles, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";

function LoginBackgroundEffects() {
  return (
    <div className="login-effects" aria-hidden="true">
      <span className="login-halo login-halo-one" />
      <span className="login-halo login-halo-two" />
      <span className="login-line login-line-one" />
      <span className="login-line login-line-two" />
      <span className="login-node login-node-one" />
      <span className="login-node login-node-two" />
      <span className="login-node login-node-three" />
      <span className="login-shape login-shape-one" />
      <span className="login-shape login-shape-two" />
    </div>
  );
}

function LoginBrand() {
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

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      await login({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      setMessage("Login successful. Opening your workspace...");
      await navigate({ to: "/home" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <LoginBackgroundEffects />
      <header className="register-header">
        <LoginBrand />
      </header>

      <section className="login-stage" aria-labelledby="login-title">
        <div className="login-card">
          <Link to="/" className="back-home">
            <ArrowLeft size={15} /> Back to SkillVia
          </Link>
          <div className="login-heading">
            <span className="register-kicker">
              <Sparkles size={14} /> Welcome to the network
            </span>
            <h1 id="login-title">Welcome back</h1>
            <p>Continue your journey with SkillVia.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="register-field">
              <Label htmlFor="login-email">Email</Label>
              <div className="register-input-wrap">
                <span className="register-input-icon" aria-hidden="true">
                  <Mail size={17} />
                </span>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="register-field">
              <Label htmlFor="login-password">Password</Label>
              <div className="register-input-wrap">
                <span className="register-input-icon" aria-hidden="true">
                  <LockKeyhole size={17} />
                </span>
                <Input
                  id="login-password"
                  name="password"
                  type={passwordVisible ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="password-toggle"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                  aria-pressed={passwordVisible}
                >
                  {passwordVisible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>

            <div className="login-options">
              <label className="remember-me">
                <input type="checkbox" name="remember" />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setMessage("Password recovery will be available in a future update.")
                }
                className="forgot-password"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" className="register-submit login-submit" disabled={submitting}>
              {submitting ? "Signing in..." : "Login"}
            </Button>
            <p className={cn("login-status", message && "is-visible")} aria-live="polite">
              {message || "Login status"}
            </p>
          </form>

          <p className="register-login">
            Don&apos;t have an account? <Link to="/register">Register</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
