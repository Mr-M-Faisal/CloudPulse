"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";
import { loginUser, registerUser } from "@/services/authService";

export default function AuthForm({ mode }) {
  const registering = mode === "register";
  const heading = registering ? "Create your account" : "Sign in";
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setShowPassword(false);
    setBusy(true);
    setError("");

    try {
      const authenticate = registering ? registerUser : loginUser;
      await authenticate(values);
      window.location.assign("/dashboard");
    } catch (error) {
      setError(apiErrorMessage(error, "CloudPulse is unavailable. Try again in a moment."));
      setBusy(false);
    }
  }

  return (
    <section>
      <h1 className="text-4xl font-bold tracking-[-.055em] sm:text-5xl">{heading}</h1>
      <p className="mt-3 text-base leading-7 text-muted">
        {registering ? "Set up your CloudPulse monitoring workspace." : "Access your CloudPulse monitoring workspace."}
      </p>
      <form onSubmit={submit} method="post" className="mt-8 grid gap-5">
        {registering && (
          <label className="field">
            Name
            <input placeholder="Your name" name="name" autoComplete="name" maxLength={100} required />
          </label>
        )}
        <label className="field">
          Email
          <input placeholder="you@example.com" name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <div className="grid gap-1.5">
          <label className="text-sm font-semibold" htmlFor="auth-password">Password</label>
          <div className="field relative">
            <input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 12 : undefined}
              aria-describedby={registering ? "password-hint" : undefined}
              autoCapitalize="none"
              spellCheck={false}
              className="pe-24 [&::-ms-reveal]:hidden"
              required
            />
            <button
              type="button"
              aria-controls="auth-password"
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={busy}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowPassword((shown) => !shown)}
              className="absolute inset-e-1 top-1/2 flex h-10 w-20 -translate-y-1/2 items-center justify-center gap-1.5 rounded-lg text-muted hover:bg-canvas hover:text-brand"
            >
              {showPassword ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {registering && <p id="password-hint" className="text-sm text-muted">Use at least 12 characters and no more than 72 UTF-8 bytes.</p>}
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button className="action action-primary mt-1 min-h-12" disabled={busy}>
          {busy ? "Please wait…" : registering ? "Create account" : "Sign in"}
          {!busy && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>
      <p className="mt-5 text-sm text-muted">
        {registering ? "Already have an account? " : "New to CloudPulse? "}
        <Link className="font-semibold text-brand hover:underline" href={registering ? "/login" : "/register"}>
          {registering ? "Sign in" : "Create account"}
        </Link>
      </p>
    </section>
  );
}
