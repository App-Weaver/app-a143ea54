"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

type Mode = "sign-in" | "sign-up";

type AuthFormProps = {
  configured: boolean;
  initialMode?: Mode;
  redirectTo?: string;
};

const inputClass =
  "w-full rounded-xl border border-white/15 bg-[#0A1E15] px-3.5 py-2.5 text-sm text-[#FDF8F0] placeholder:text-white/40 focus:border-[#E6B85C] focus:ring-2 focus:ring-[#E6B85C]/25 focus:outline-none";

export function AuthForm({ configured, initialMode = "sign-in", redirectTo = "/" }: AuthFormProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!configured) {
    return (
      <p role="status" className="max-w-sm rounded-2xl border border-[#E6B85C]/30 bg-[#133022]/90 p-5 text-center text-sm text-[#FDF8F0]/80">
        Sign-in isn&apos;t set up yet. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET to enable it.
      </p>
    );
  }

  const callbackURL = () => new URL(redirectTo, window.location.origin).toString();

  async function handleGoogle() {
    setError(null);
    setPending("google");
    try {
      const result = await authClient.signIn.social({ provider: "google", callbackURL: callbackURL() });
      if (result?.error) {
        setError(result.error.message || "Could not start Google sign-in.");
        setPending(null);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setPending(null);
    }
  }

  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setPending("email");
    const trimmedEmail = email.trim().toLowerCase();
    try {
      const result = mode === "sign-up"
        ? await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: name.trim() || trimmedEmail.split("@")[0],
          callbackURL: callbackURL(),
        })
        : await authClient.signIn.email({ email: trimmedEmail, password, callbackURL: callbackURL() });
      if (result.error) {
        setError(result.error.message || "Authentication failed.");
        setPending(null);
        return;
      }
      if (mode === "sign-up" && !(result.data && "token" in result.data && result.data.token)) {
        setInfo(`Check ${trimmedEmail} to verify your email, then sign in.`);
        setMode("sign-in");
        setPending(null);
        return;
      }
      window.location.assign(redirectTo);
    } catch {
      setError("Authentication request failed. Please try again.");
      setPending(null);
    }
  }

  return (
    <div className="animate-spring-pop w-full max-w-sm rounded-3xl border border-[#E6B85C]/35 bg-[#133022]/95 p-6 shadow-2xl">
      <h1 className="font-display mb-4 text-2xl font-bold text-[#FDF8F0]">{mode === "sign-in" ? "Sign in" : "Create an account"}</h1>
      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={pending !== null}
        className="btn-tactile w-full rounded-xl border border-[#E6B85C]/35 bg-white/10 px-4 py-2.5 text-sm font-semibold text-[#FDF8F0] transition hover:bg-white/15 disabled:opacity-60"
      >
        {pending === "google" ? "Redirecting…" : "Continue with Google"}
      </button>
      <div className="my-4 flex items-center gap-3 text-xs text-white/45">
        <span className="h-px flex-1 bg-white/15" />
        or
        <span className="h-px flex-1 bg-white/15" />
      </div>
      <form onSubmit={(event) => void handleEmail(event)} className="space-y-3">
        {mode === "sign-up" && (
          <input
            aria-label="Name"
            placeholder="Name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        )}
        <input
          aria-label="Email"
          type="email"
          required
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
        />
        <input
          aria-label="Password"
          type="password"
          required
          minLength={8}
          placeholder="Password"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
        />
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {info && <p role="status" className="text-sm text-emerald-300">{info}</p>}
        <button
          type="submit"
          disabled={pending !== null}
          className="btn-tactile w-full rounded-xl bg-[#9E1B32] px-4 py-2.5 text-sm font-bold text-[#FDF8F0] ring-1 ring-[#E6B85C]/40 transition hover:brightness-110 disabled:opacity-60"
        >
          {pending === "email" ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          setError(null);
        }}
        className="mt-4 text-sm text-[#E6B85C] hover:underline"
      >
        {mode === "sign-in" ? "Need an account? Sign up" : "Have an account? Sign in"}
      </button>
    </div>
  );
}
