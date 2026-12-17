import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { classStore, normalizeJoinCode, writeActiveClassId } from "@/data/classes";
import { useSessionUser } from "@/hooks/use-session-user";
import { clearJoinCode } from "@/lib/pending-join";
import { RouteError, RouteNotFound } from "@/components/route-error";
import { getSiteOrigin } from "@/lib/site.functions";

export const Route = createFileRoute("/join/$code")({
  // The site's own address, so the link preview in WhatsApp can show the share image.
  loader: () => (typeof window === "undefined" ? getSiteOrigin() : window.location.origin),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  head: ({ loaderData }) => ({
    meta: [
      ...(loaderData
        ? [
            { property: "og:image", content: `${loaderData}/og-image.png` },
            { property: "og:image:width", content: "1200" },
            { property: "og:image:height", content: "630" },
            { name: "twitter:image", content: `${loaderData}/og-image.png` },
          ]
        : []),
      { title: "Join a class — Aaj Kya Hai?" },
      { name: "description", content: "You've been invited to a class timetable on Aaj Kya Hai?" },
      { property: "og:title", content: "Join my class on Aaj Kya Hai?" },
      {
        property: "og:description",
        content: "See our lecture timetable, what's next and what's cancelled, all in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const t = useT();
  const { code: rawCode } = Route.useParams();
  const code = normalizeJoinCode(rawCode);
  const user = useSessionUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    classStore
      .join(code)
      .then(async (joined) => {
        clearJoinCode();
        writeActiveClassId(joined.id);
        await queryClient.invalidateQueries({ queryKey: ["classes"] });
        if (alive) await navigate({ to: "/timetable", replace: true });
      })
      .catch(() => {
        clearJoinCode();
        if (alive) setError(t("We couldn't find a class with that code. Check it and try again."));
      });
    return () => {
      alive = false;
    };
  }, [user, code, navigate, queryClient]);

  return (
    <div className="app-shell">
      <AppHeader />
      <main id="main" className="auth-page">
        <section className="auth-card join-card">
          <span className="empty-icon">
            <Users size={32} strokeWidth={1.6} />
          </span>
          <h1>{t("You're invited to a class")}</h1>
          <p className="join-code" aria-label={`Join code ${code}`}>
            {code}
          </p>
          {error ? (
            <>
              <p className="form-error" role="alert">
                {error}
              </p>
              <Link to="/timetable" className="sheet-button auth-submit">
                {t("Go to my timetable")}
              </Link>
            </>
          ) : user === null ? (
            <>
              <p className="auth-lead">{t("Sign in to see this class's timetable.")}</p>
              <Link to="/auth" search={{ join: code }} className="sheet-button auth-submit">
                {t("Sign in to join")}
              </Link>
            </>
          ) : (
            <p className="auth-lead" role="status">
              {t("Joining the class…")}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
