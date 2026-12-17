import { createFileRoute, Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useState } from "react";
import { CalendarDays, Menu, Plus, Sun, Users, WifiOff } from "lucide-react";
import { changeStore, holidayStore } from "@/data/changes";
import {
  canEdit,
  pickActiveClass,
  readActiveClassId,
  writeActiveClassId,
  type ClassMembership,
} from "@/data/classes";
import {
  dayNames,
  lectureStore,
  readLocalLectures,
  type Lecture,
  type LectureDay,
} from "@/data/lectures";
import { supabase } from "@/integrations/supabase/client";
import {
  activeLectures,
  dateForDay,
  dateKey,
  formatDateKey,
  getNextActiveLecture,
  resolveDay,
  type DayLecture,
} from "@/lib/day-schedule";
import {
  changesQuery,
  classesQuery,
  clearOfflineCopies,
  holidaysQuery,
  lecturesQuery,
} from "@/lib/queries";
import { shareMessage, whatsappLink } from "@/lib/share";
import { useInstallPrompt } from "@/lib/install-prompt";
import { useOnline } from "@/hooks/use-online";
import { IntroTour, introSeen } from "@/components/intro-tour";
import { TimetableSkeleton } from "@/components/timetable-skeleton";
import { clockFromDate } from "@/lib/schedule";
import { useNow } from "@/hooks/use-now";
import { AppHeader } from "@/components/app-header";
import { RouteError, RouteNotFound } from "@/components/route-error";
import { ClassOnboarding } from "@/components/classes/class-onboarding";
import { AppMenu } from "@/components/schedule/app-menu";
import { CalendarExport } from "@/components/schedule/calendar-export";
import { DayView } from "@/components/schedule/day-view";
import { EmptyState } from "@/components/schedule/empty-state";
import { HolidaysSheet } from "@/components/schedule/holidays-sheet";
import { LectureDetails } from "@/components/schedule/lecture-details";
import { LectureForm } from "@/components/schedule/lecture-form";
import { TodayView } from "@/components/schedule/today-view";
import { WeekView } from "@/components/schedule/week-view";

type HomeSearch = { tab?: string; day?: number; view?: string };

export const Route = createFileRoute("/_authenticated/timetable")({
  validateSearch: (search: Record<string, unknown>): HomeSearch => {
    const tab = search["tab"];
    const day = Number(search["day"]);
    const view = search["view"];
    return {
      ...(typeof tab === "string" ? { tab } : {}),
      ...(search["day"] !== undefined && Number.isInteger(day) ? { day } : {}),
      ...(typeof view === "string" ? { view } : {}),
    };
  },
  loader: async ({ context }) => {
    const classes = await context.queryClient.ensureQueryData(classesQuery(context.user.id));
    const active = pickActiveClass(classes, readActiveClassId());
    if (!active) return;
    const from = dateKey(new Date());
    await Promise.all([
      context.queryClient.ensureQueryData(lecturesQuery(active.id)),
      context.queryClient.ensureQueryData(changesQuery(active.id, from)),
      context.queryClient.ensureQueryData(holidaysQuery(active.id, from)),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Timetable — Aaj Kya Hai?" },
      { name: "description", content: "Your class timetable: what's on now and what's next." },
      { property: "og:title", content: "Timetable — Aaj Kya Hai?" },
      { property: "og:description", content: "Your class timetable, at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  pendingComponent: TimetableSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: TimetablePage,
});

const tabs = ["today", "tomorrow", "week"] as const;
type Tab = (typeof tabs)[number];
const labels: Record<Tab, string> = { today: "Today", tomorrow: "Tomorrow", week: "Week" };

type Sheet = "menu" | "calendar" | "holidays" | null;

function TimetablePage() {
  const t = useT();
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: classes } = useSuspenseQuery(classesQuery(user.id));
  const [preferredId, setPreferredId] = useState(readActiveClassId);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [showIntro, setShowIntro] = useState(() => !introSeen());
  const active = pickActiveClass(classes, preferredId);
  // Shares the timetable's own cache entry; only asks once a class is open.
  const lectureCount =
    useQuery({ ...lecturesQuery(active?.id ?? ""), enabled: active !== undefined }).data?.length ?? 0;

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearOfflineCopies();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="app-shell">
      <AppHeader>
        {active && (
          <Link to="/class" className="import-link class-chip" aria-label={t("Class: {name}", { name: active.name })}>
            <Users size={17} />
            <span>{active.name}</span>
          </Link>
        )}
        <button id="timetable-menu" className="help-button" aria-label={t("Menu")} onClick={() => setSheet("menu")}>
          <Menu size={20} />
        </button>
      </AppHeader>
      {active ? (
        <Suspense fallback={<TimetableSkeleton />}>
          <ClassTimetable
            key={active.id}
            klass={active}
            sheet={sheet}
            onSheet={setSheet}
          />
        </Suspense>
      ) : (
        <main id="main" className="main-content">
          <section className="greeting">
            <div>
              <h1>
                {t("Let's set up your class")}<span>.</span>
              </h1>
              <p>{t("Create one for your division, or join the one a classmate made.")}</p>
            </div>
          </section>
          <ClassOnboarding
            localCount={readLocalLectures().length}
            onReady={(id) => {
              writeActiveClassId(id);
              setPreferredId(id);
              void queryClient.invalidateQueries({ queryKey: ["classes"] });
            }}
          />
        </main>
      )}
      <AppMenu
        open={sheet === "menu"}
        className={active?.name}
        shareUrl={
          active
            ? whatsappLink(shareMessage(active.name, active.joinCode, window.location.origin))
            : undefined
        }
        editable={canEdit(active?.role)}
        hasLectures={lectureCount > 0}
        onCalendar={() => setSheet("calendar")}
        onHolidays={() => setSheet("holidays")}
        onSignOut={() => void signOut()}
        onClose={() => setSheet(null)}
      />
      {showIntro && <IntroTour onDone={() => setShowIntro(false)} />}
    </div>
  );
}

function ClassTimetable({
  klass,
  sheet,
  onSheet,
}: {
  klass: ClassMembership;
  sheet: Sheet;
  onSheet: (sheet: Sheet) => void;
}) {
  const t = useT();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const date = useNow();
  const [fromDate] = useState(() => dateKey(new Date()));
  const { data: lectures } = useSuspenseQuery(lecturesQuery(klass.id));
  const { data: changes } = useSuspenseQuery(changesQuery(klass.id, fromDate));
  const { data: holidays } = useSuspenseQuery(holidaysQuery(klass.id, fromDate));
  const [selected, setSelected] = useState<DayLecture | null>(null);
  const [form, setForm] = useState<{ lecture: Lecture | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const online = useOnline();
  const installer = useInstallPrompt();
  const [installDismissed, setInstallDismissed] = useState(false);
  // Offline shows the copy saved on this device; changes need a connection.
  const editable = canEdit(klass.role) && online;

  const write = useMutation({
    mutationFn: (job: { run: () => Promise<void>; refresh: string[] }) => job.run(),
    onMutate: () => setError(null),
    onSuccess: (_result, job) =>
      Promise.all(
        job.refresh.map((key) => queryClient.invalidateQueries({ queryKey: [key, klass.id] })),
      ),
    onError: (cause) =>
      setError(
        /row-level security|permission/i.test(cause.message)
          ? t("Only the class creator and admins can change the timetable.")
          : t("That didn't save. Check your connection and try again."),
      ),
  });

  // First login: lectures saved on this device before accounts move into the user's own class.
  useEffect(() => {
    if (klass.role !== "owner") return;
    let alive = true;
    lectureStore
      .moveLocalLectures(klass.id)
      .then(async (moved) => {
        if (moved === 0) return;
        await queryClient.invalidateQueries({ queryKey: ["lectures", klass.id] });
        if (alive) {
          setNotice(
            t(
              moved === 1
                ? "Moved {n} lecture saved on this device into {name}."
                : "Moved {n} lectures saved on this device into {name}.",
              { n: moved, name: klass.name },
            ),
          );
        }
      })
      .catch(() => {
        if (alive) {
          setError(
            t(
              "We couldn't move the lectures saved on this device yet. They're still here; reload to try again.",
            ),
          );
        }
      });
    return () => {
      alive = false;
    };
  }, [klass.id, klass.role, klass.name, queryClient]);

  if (!date) return <TimetableSkeleton />;

  const clock = clockFromDate(date);
  const todayKey = dateKey(date);
  // The next seven days starting today, indexed by weekday.
  const days = dayNames.map((_name, day) =>
    resolveDay(lectures, dateForDay(date, day), changes, holidays),
  );
  const tab: Tab = tabs.find((name) => name === search.tab) ?? "today";
  const today = clock.day as LectureDay;
  const tomorrow = ((clock.day + 1) % 7) as LectureDay;
  const weekDay = (
    search.day !== undefined && search.day >= 0 && search.day <= 6 ? search.day : today
  ) as LectureDay;
  const weekMode = search.view === "grid" ? "grid" : "day";
  const viewedDay = tab === "today" ? today : tab === "tomorrow" ? tomorrow : weekDay;
  const todaySchedule = days[today];
  const tomorrowSchedule = days[tomorrow];
  const counts: Record<Tab, number> = {
    today: activeLectures(todaySchedule?.lectures ?? []).length,
    tomorrow: activeLectures(tomorrowSchedule?.lectures ?? []).length,
    week: lectures.length,
  };
  const go = (patch: HomeSearch) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });

  return (
    <>
      <main id="main" className="main-content" data-testid="schedule-ready">
        {!online && (
          <p className="form-warning page-notice" role="status">
            <WifiOff size={17} /> {t("You're offline. This is the timetable saved on this device.")}
          </p>
        )}
        {installer.available && !installDismissed && (
          <div className="install-banner" role="region" aria-label={t("Install app")}>
            <p>
              <strong>{t("Install Aaj Kya Hai?")}</strong>
              <span>{t("Open your timetable from your home screen, even without internet.")}</span>
            </p>
            <button className="mini-button primary" onClick={() => void installer.install()}>
              {t("Install app")}
            </button>
            <button className="mini-button" onClick={() => setInstallDismissed(true)}>
              {t("Not now")}
            </button>
          </div>
        )}
        {notice && (
          <p className="export-done page-notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="form-warning page-notice" role="alert">
            {error}
          </p>
        )}
        <section className="greeting">
          <div>
            <div className="morning-label">
              <Sun size={17} /> {klass.name.toUpperCase()}
              {!canEdit(klass.role) && ` · ${t("VIEW ONLY")}`}
            </div>
            <h1>
              {t("Hey, what's on today")}<span>?</span>
            </h1>
            <p>{t("Your lectures, lined up. One less thing to think about.")}</p>
          </div>
          <div className="date-card">
            <CalendarDays size={19} />
            <div>
              <strong>
                {date.toLocaleDateString(undefined, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </strong>
              <span>
                {t("Right now")} <span className="date-dot">·</span>{" "}
                {date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
              </span>
            </div>
          </div>
        </section>
        <div className="day-tabs" role="tablist" aria-label={t("Schedule day")}>
          {tabs.map((name) => (
            <button
              key={name}
              role="tab"
              id={`${name}-tab`}
              aria-selected={tab === name}
              aria-controls="schedule-panel"
              tabIndex={tab === name ? 0 : -1}
              onKeyDown={(event) => {
                const index = tabs.indexOf(name);
                const next = event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
                  : event.key === "ArrowLeft" ? tabs[(index + tabs.length - 1) % tabs.length]
                  : event.key === "Home" ? tabs[0]
                  : event.key === "End" ? tabs[tabs.length - 1] : undefined;
                if (next) {
                  event.preventDefault();
                  document.getElementById(`${next}-tab`)?.focus();
                  go({ tab: next });
                }
              }}
              onClick={() => go({ tab: name })}
            >
              {name === "today" && <Sun size={17} />}
              {t(labels[name])}
              <span className="tab-count">{counts[name]}</span>
            </button>
          ))}
          <span className="tabs-note">
            <span className="tiny-dot" /> {t("A good day to show up.")}
          </span>
        </div>
        <div role="tabpanel" id="schedule-panel" aria-labelledby={`${tab}-tab`}>
          {lectures.length === 0 ? (
            <EmptyState editable={editable} onAdd={() => setForm({ lecture: null })} />
          ) : tab === "today" && todaySchedule ? (
            <TodayView
              day={todaySchedule}
              clock={clock}
              upcoming={getNextActiveLecture(lectures, date, changes, holidays)}
              onOpen={setSelected}
            />
          ) : tab === "tomorrow" && tomorrowSchedule ? (
            <DayView
              title={`${t("Tomorrow")} · ${formatDateKey(tomorrowSchedule.date)}`}
              dayName="tomorrow"
              when="tomorrow"
              day={tomorrowSchedule}
              editable={editable}
              onOpen={setSelected}
            />
          ) : (
            <WeekView
              days={days}
              clock={clock}
              selectedDay={weekDay}
              mode={weekMode}
              editable={editable}
              onSelectDay={(day) => go({ day })}
              onModeChange={(view) => go({ view })}
              onOpen={setSelected}
            />
          )}
        </div>
        <footer className="app-footer">
          <span>Less “kahan jaana hai?” More “I've got this.”</span>
          <span>
            {t("Made for your campus days")} <span className="footer-flower">✳</span>
          </span>
        </footer>
      </main>
      {editable && (
        <button className="fab" aria-label={t("Add lecture")} onClick={() => setForm({ lecture: null })}>
          <Plus size={28} />
        </button>
      )}
      <LectureDetails
        lecture={selected}
        clock={clock}
        todayKey={todayKey}
        editable={editable}
        onClose={() => setSelected(null)}
        onEdit={(lecture) => {
          setSelected(null);
          setForm({ lecture });
        }}
        onDelete={(lecture) => {
          setSelected(null);
          write.mutate({
            run: () => lectureStore.remove(lecture.id),
            refresh: ["lectures", "changes"],
          });
        }}
        onSaveChange={(input) => {
          setSelected(null);
          write.mutate({ run: () => changeStore.save(klass.id, input), refresh: ["changes"] });
        }}
        onRemoveChange={(id) => {
          setSelected(null);
          write.mutate({ run: () => changeStore.remove(id), refresh: ["changes"] });
        }}
      />
      <LectureForm
        open={form !== null}
        lecture={form?.lecture ?? null}
        lectures={lectures}
        defaultDay={viewedDay}
        onSave={(input, id) => {
          setForm(null);
          write.mutate({
            run: () =>
              id ? lectureStore.update(klass.id, id, input) : lectureStore.create(klass.id, input),
            refresh: ["lectures"],
          });
        }}
        onClose={() => setForm(null)}
      />
      <CalendarExport
        open={sheet === "calendar"}
        lectures={lectures}
        onClose={() => onSheet(null)}
      />
      <HolidaysSheet
        open={sheet === "holidays"}
        holidays={holidays}
        editable={editable}
        todayKey={todayKey}
        onAdd={(input) =>
          write.mutate({ run: () => holidayStore.create(klass.id, input), refresh: ["holidays"] })
        }
        onRemove={(id) =>
          write.mutate({ run: () => holidayStore.remove(id), refresh: ["holidays"] })
        }
        onClose={() => onSheet(null)}
      />
    </>
  );
}
