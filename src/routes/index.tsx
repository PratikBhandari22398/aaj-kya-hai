import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useEffect, useState, type FormEvent } from "react";
import { BellRing, CalendarClock, Users } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Preferences } from "@/components/preferences";
import { normalizeJoinCode } from "@/data/classes";
import { useSessionUser } from "@/hooks/use-session-user";
import { RouteError, RouteNotFound } from "@/components/route-error";
import { getSiteOrigin } from "@/lib/site.functions";

export const Route = createFileRoute("/")({
  // The site's own address, so the share image below can be a full link.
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
            { property: "og:url", content: `${loaderData}/` },
          ]
        : []),
      { title: "Aaj Kya Hai? — Your class timetable, shared and live." },
      {
        name: "description",
        content:
          "See what lecture is next, where to go and when you're free. One timetable for the whole class, with cancellations and holidays.",
      },
      { property: "og:title", content: "Aaj Kya Hai? — Your class timetable, shared and live." },
      {
        property: "og:description",
        content: "Less timetable hunting. One shared, always-current timetable for your class.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const t = useT();
  const user = useSessionUser();
  const navigate = useNavigate();
  const [code, setCode] = useState("");

  // Signed-in students skip the welcome page and go straight to their timetable.
  useEffect(() => {
    if (user) void navigate({ to: "/timetable", replace: true });
  }, [user, navigate]);

  function join(event: FormEvent) {
    event.preventDefault();
    const clean = normalizeJoinCode(code);
    if (clean) void navigate({ to: "/join/$code", params: { code: clean } });
  }

  return (
    <div className="app-shell">
      <AppHeader>
        <Link to="/auth" className="import-link" aria-label={t("Sign in")}>
          <span className="always">{t("Sign in")}</span>
        </Link>
      </AppHeader>
      <main id="main" className="main-content landing">
        <section className="landing-hero">
          <p className="morning-label">{t("LESS GUESSING, MORE LEARNING")}</p>
          <h1>
            {t("Aaj kya hai")}<span>?</span> {t("Know in one glance.")}
          </h1>
          <p>
            {t("Your class's lecture timetable, shared with everyone in it: what's on now, what's next, and what got cancelled.")}
          </p>
          <div className="landing-actions">
            <Link to="/auth" className="sheet-button empty-button">
              {t("Get started")}
            </Link>
            <form onSubmit={join} className="landing-join">
              <label htmlFor="landing-code" className="sr-only">
                {t("Join code")}
              </label>
              <input
                id="landing-code"
                value={code}
                maxLength={12}
                placeholder={t("Have a join code?")}
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(event) => setCode(event.target.value.toUpperCase())}
              />
              <button type="submit" className="sheet-button secondary empty-button">
                {t("Join")}
              </button>
            </form>
          </div>
        </section>
        <ul className="landing-points">
          <li>
            <CalendarClock size={24} />
            <strong>{t("Live today view")}</strong>
            <span>{t("A countdown to your next lecture, time left in the current one, and free gaps.")}</span>
          </li>
          <li>
            <Users size={24} />
            <strong>{t("One timetable per class")}</strong>
            <span>Share a join code. Classmates see the same timetable; admins keep it right.</span>
          </li>
          <li>
            <BellRing size={24} />
            <strong>{t("Changes everyone sees")}</strong>
            <span>{t("Cancelled, rescheduled or a substitute teacher for one date, plus holidays.")}</span>
          </li>
        </ul>
        <div className="public-preferences">
          <Preferences />
        </div>
      </main>
    </div>
  );
}
