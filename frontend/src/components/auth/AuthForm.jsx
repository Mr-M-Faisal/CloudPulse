"use client";

import Link from "next/link";
import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";
import { loginUser, registerUser } from "@/services/authService";

export default function AuthForm({ mode }) {
  const registering = mode === "register";
  const heading = registering ? "Create your account" : "Sign in";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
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
    <section className="panel p-6 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
      <form onSubmit={submit} method="post" className="mt-6 grid gap-4">
        {registering && (
          <label className="field">
            Name
            <input name="name" autoComplete="name" maxLength={100} required />
          </label>
        )}
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <label className="field">
          Password
          <input
            name="password"
            type="password"
            autoComplete={registering ? "new-password" : "current-password"}
            minLength={registering ? 12 : undefined}
            aria-describedby={registering ? "password-hint" : undefined}
            required
          />
          {registering && <span id="password-hint" className="text-sm font-normal text-slate-400">Use at least 12 characters and no more than 72 UTF-8 bytes.</span>}
        </label>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <button className="action action-primary mt-1" disabled={busy}>
          {busy ? "Please wait…" : registering ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-5 text-sm text-slate-300">
        {registering ? "Already have an account? " : "New to CloudPulse? "}
        <Link className="font-semibold text-teal-300 hover:underline" href={registering ? "/login" : "/register"}>
          {registering ? "Sign in" : "Create account"}
        </Link>
      </p>
    </section>
  );
}
