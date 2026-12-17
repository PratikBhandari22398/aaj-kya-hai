import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { AppHeader } from "@/components/app-header";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Aaj Kya Hai?" },
      { name: "description", content: "Choose a new password for your Aaj Kya Hai? account." },
      { property: "og:title", content: "Set a new password — Aaj Kya Hai?" },
      { property: "og:description", content: "Choose a new password for your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const t = useT();
  const navigate = useNavigate();
  const [fromLink, setFromLink] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFromLink(window.location.hash.includes("type=recovery"));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError(failure.message);
      return;
    }
    await navigate({ to: "/timetable", replace: true });
  }

  return (
    <div className="app-shell">
      <AppHeader />
      <main id="main" className="auth-page">
        <section className="auth-card">
          <h1>{t("Set a new password")}</h1>
          {fromLink === false ? (
            <>
              <p className="auth-lead">
                {t("This page only works from the reset link in your email. Ask for a new link from the sign-in page.")}
              </p>
              <Link to="/auth" className="sheet-button auth-submit">
                {t("Go to sign in")}
              </Link>
            </>
          ) : (
            <form onSubmit={submit}>
              <p className="auth-lead">{t("Pick a password you haven't used here before.")}</p>
              <div className="form-field">
                <label htmlFor="new-password">{t("New password")}</label>
                <input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </div>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="sheet-button auth-submit" disabled={busy}>
                {t("Save password")}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
