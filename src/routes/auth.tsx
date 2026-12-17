import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppHeader } from "@/components/app-header";
import { Preferences } from "@/components/preferences";
import { normalizeJoinCode } from "@/data/classes";
import { useSessionUser } from "@/hooks/use-session-user";
import { supabase } from "@/integrations/supabase/client";
import { pendingJoinCode, rememberJoinCode } from "@/lib/pending-join";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { join?: string } => {
    const join = search["join"];
    return typeof join === "string" && normalizeJoinCode(join) ? { join: normalizeJoinCode(join) } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — Aaj Kya Hai?" },
      { name: "description", content: "Sign in to see and share your class timetable." },
      { property: "og:title", content: "Sign in — Aaj Kya Hai?" },
      { property: "og:description", content: "Sign in to see and share your class timetable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const t = useT();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const user = useSessionUser();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (search.join) rememberJoinCode(search.join);
  }, [search.join]);

  function enterApp() {
    const code = pendingJoinCode();
    void (code
      ? navigate({ to: "/join/$code", params: { code }, replace: true })
      : navigate({ to: "/timetable", replace: true }));
  }
  useEffect(() => {
    if (user) enterApp();
    // enterApp only reads storage and the stable navigate function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) throw failure;
        setNotice(t("If that email has an account, a reset link is on its way."));
      } else if (mode === "signup") {
        const { data, error: failure } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: { full_name: name.trim() },
          },
        });
        if (failure) throw failure;
        if (data.session) enterApp();
        else setNotice(t("Check your email and tap the link to confirm your account."));
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (failure) throw failure;
        enterApp();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError(null);
    const { data, error: failure } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth`,
        skipBrowserRedirect: true,
      },
    });
    if (failure || !data?.url) {
      setError(t("Google sign-in didn't finish. Please try again."));
      return;
    }
    try {
      // Check before leaving the page so an unconfigured OAuth provider shows a clean message
      // instead of navigating the user to a raw JSON 400 error.
      const probe = await fetch(data.url, { redirect: "manual" });
      if (probe.status === 400) {
        const body = (await probe.json().catch(() => ({}))) as { msg?: string };
        setError(
          body.msg?.includes("missing OAuth secret")
            ? "Google sign-in isn't configured on this backend yet. Please sign in with email and password."
            : body.msg || t("Google sign-in didn't finish. Please try again."),
        );
        return;
      }
    } catch {
      // Opaque/cross-origin redirect failures are expected when OAuth succeeds; proceed normally.
    }
    window.location.assign(data.url);
  }

  const title =
    mode === "signup"
      ? t("Create your account")
      : mode === "forgot"
        ? t("Reset your password")
        : t("Welcome back");

  return (
    <div className="app-shell">
      <AppHeader />
      <main id="main" className="auth-page">
        <section className="auth-card">
          <h1>{title}</h1>
          <p className="auth-lead">
            {search.join
              ? t("Sign in to join the class with code {code}.", { code: search.join })
              : t("Sign in to see your class timetable on any device.")}
          </p>
          {mode !== "forgot" && (
            <>
              <button type="button" className="google-button" onClick={() => void google()}>
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                {t("Continue with Google")}
              </button>
              <p className="auth-divider">
                <span>{t("or with email")}</span>
              </p>
            </>
          )}
          <form onSubmit={submit}>
            {mode === "signup" && (
              <div className="form-field">
                <label htmlFor="auth-name">{t("Your name")}</label>
                <input
                  id="auth-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={60}
                  required
                />
              </div>
            )}
            <div className="form-field">
              <label htmlFor="auth-email">{t("Email")}</label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </div>
            {mode !== "forgot" && (
              <div className="form-field">
                <label htmlFor="auth-password">{t("Password")}</label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  minLength={6}
                  required
                />
              </div>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="export-done" role="status">
                {notice}
              </p>
            )}
            <button type="submit" className="sheet-button auth-submit" disabled={busy}>
              {mode === "signup"
                ? t("Create account")
                : mode === "forgot"
                  ? t("Send reset link")
                  : t("Sign in")}
            </button>
          </form>
          <div className="auth-links">
            {mode === "signin" && (
              <>
                <button type="button" onClick={() => setMode("signup")}>
                  {t("New here? Create an account")}
                </button>
                <button type="button" onClick={() => setMode("forgot")}>
                  {t("Forgot password?")}
                </button>
              </>
            )}
            {mode !== "signin" && (
              <button type="button" onClick={() => setMode("signin")}>
                {t("Back to sign in")}
              </button>
            )}
          </div>
          <Link to="/" className="auth-home">
            {t("Back to home")}
          </Link>
        </section>
        <div className="public-preferences">
          <Preferences />
        </div>
      </main>
    </div>
  );
}
