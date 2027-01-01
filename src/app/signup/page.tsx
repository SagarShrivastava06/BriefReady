"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { useAuthWorkspace } from "@/components/providers/auth-workspace-provider";
import { signupSchema } from "@/lib/validation";

function mapSignupError(error: unknown): string {
  const msg = error instanceof Error ? error.message : "";
  if (msg.includes("auth/email-already-in-use")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (msg.includes("auth/operation-not-allowed")) {
    return "Email/Password sign-up is not yet enabled in Firebase Authentication. Enable it in the Firebase Console or continue with Google.";
  }
  if (msg.includes("auth/weak-password")) {
    return "Please choose a stronger password (at least 8 characters with letters and numbers).";
  }
  if (msg.includes("auth/popup-closed-by-user")) {
    return "Sign-in window was closed before completing authentication.";
  }
  return "Unable to create your account right now. Please try again.";
}

export default function SignupPage() {
  const router = useRouter();
  const { signUpWithEmail, signInWithGoogle } = useAuthWorkspace();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const parsed = signupSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
      acceptTerms,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await signUpWithEmail(fullName, email, password);
      router.push("/onboarding");
    } catch (err) {
      setAuthError(mapSignupError(err));
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrors({});
    setAuthError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
      router.push("/onboarding");
    } catch (err) {
      setAuthError(mapSignupError(err));
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your BriefReady account"
      subtitle="Choose Freelancer, Client, or Company workspace on the next step."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleSubmitting || submitting}
          className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60"
        >
          {googleSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
          )}
          Continue with Google
        </button>

        <div className="relative my-3">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-surface px-2.5 text-subtle-foreground">or register with email</span>
          </div>
        </div>

        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-foreground">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Rivera"
            className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none"
          />
          {errors.fullName && <p className="mt-1.5 text-xs text-missing">{errors.fullName}</p>}
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-foreground">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@studio.com"
            className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none"
          />
          {errors.email && <p className="mt-1.5 text-xs text-missing">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-foreground">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 chars with letter and number"
              className="block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 pr-11 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-subtle-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1.5 text-xs text-missing">{errors.password}</p>}
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-sm font-medium text-foreground">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            className="mt-1.5 block w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus:border-accent focus:outline-none"
          />
          {errors.confirmPassword && (
            <p className="mt-1.5 text-xs text-missing">{errors.confirmPassword}</p>
          )}
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
            />
            <span>
              I understand BriefReady briefs are planning tools (not legal contracts) and I will avoid pasting confidential client secrets.
            </span>
          </label>
          {errors.acceptTerms && <p className="mt-1.5 text-xs text-missing">{errors.acceptTerms}</p>}
        </div>

        {authError && (
          <div className="flex items-start gap-2.5 rounded-lg border border-missing-border bg-missing-soft/60 p-3 text-xs leading-relaxed text-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-missing" />
            <span>{authError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || googleSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Create account
        </button>
      </form>
    </AuthShell>
  );
}
