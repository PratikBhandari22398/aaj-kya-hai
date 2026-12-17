import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, Check, ImageUp, LoaderCircle, TriangleAlert } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { RouteError, RouteNotFound } from "@/components/route-error";
import { canEdit, pickActiveClass, readActiveClassId } from "@/data/classes";
import { classesQuery, lecturesQuery } from "@/lib/queries";
import {
  lectureColors,
  lectureStore,
  type Lecture,
  type LectureColor,
  type LectureInput,
} from "@/data/lectures";
import { findOverlaps } from "@/lib/schedule";
import {
  readGeminiApiKey,
  readTimetableImage,
  saveGeminiApiKey,
} from "@/lib/timetable-ocr";
import type { LectureDraft } from "@/lib/timetable-parser";
import { ReviewTable, rowProblems, type ReviewRow } from "@/components/import/review-table";

export const Route = createFileRoute("/_authenticated/import")({
  loader: async ({ context }) => {
    const classes = await context.queryClient.ensureQueryData(classesQuery(context.user.id));
    const active = pickActiveClass(classes, readActiveClassId());
    if (active) await context.queryClient.ensureQueryData(lecturesQuery(active.id));
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  head: () => ({
    meta: [
      { title: "Import from photo — Aaj Kya Hai?" },
      {
        name: "description",
        content:
          "Snap your college timetable and turn it into lectures. Review every row before saving.",
      },
      { property: "og:title", content: "Import from photo — Aaj Kya Hai?" },
      {
        property: "og:description",
        content: "Turn a photo of your timetable into your weekly lecture schedule.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ImportPage,
});

type Step = "pick" | "reading" | "review";

const emptyDraft: LectureDraft = {
  subject: "",
  teacher: "",
  room: "",
  day: 1,
  startTime: "09:00",
  endTime: "10:00",
};

/** The same subject keeps one colour; new subjects take the next colour in turn. */
function withColors(drafts: LectureDraft[], existing: Lecture[]): LectureInput[] {
  const bySubject = new Map<string, LectureColor>(
    existing.map((lecture) => [lecture.subject.trim().toLowerCase(), lecture.color]),
  );
  return drafts.map((draft) => {
    const name = draft.subject.trim().toLowerCase();
    const color =
      bySubject.get(name) ?? lectureColors[bySubject.size % lectureColors.length] ?? "blue";
    bySubject.set(name, color);
    return {
      ...draft,
      subject: draft.subject.trim(),
      teacher: draft.teacher.trim(),
      room: draft.room.trim(),
      color,
    };
  });
}

function ImportPage() {
  const t = useT();
  const { user } = Route.useRouteContext();
  const { data: classes } = useSuspenseQuery(classesQuery(user.id));
  const active = pickActiveClass(classes, readActiveClassId());
  if (!active || !canEdit(active.role)) {
    return (
      <div className="app-shell">
        <AppHeader />
        <main id="main" className="auth-page">
          <section className="auth-card">
            <h1>{t("Import from photo")}</h1>
            <p className="auth-lead">
              {active
                ? t("Only your class creator and admins can add lectures.")
                : t("Create a class first, then import its timetable from a photo.")}
            </p>
            <Link to="/timetable" className="sheet-button auth-submit">
              {t("Back to timetable")}
            </Link>
          </section>
        </main>
      </div>
    );
  }
  return <ImportFlow classId={active.id} className={active.name} />;
}

function ImportFlow({ classId, className }: { classId: string; className: string }) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: existing } = useSuspenseQuery(lecturesQuery(classId));
  const [step, setStep] = useState<Step>("pick");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [foundCount, setFoundCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showProblems, setShowProblems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [geminiKey, setGeminiKey] = useState(readGeminiApiKey);
  const [showAiOption, setShowAiOption] = useState(() => readGeminiApiKey() !== "");
  const nextKey = useRef(0);
  const runId = useRef(0);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const toRow = (draft: LectureDraft): ReviewRow => ({ ...draft, key: nextKey.current++ });

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image. Choose a photo or screenshot of your timetable.");
      return;
    }
    const run = ++runId.current;
    setError(null);
    setProgress(0);
    setShowProblems(false);
    setImageUrl(URL.createObjectURL(file));
    setStep("reading");
    try {
      const drafts = await readTimetableImage(
        file,
        (fraction) => {
          if (run === runId.current) setProgress(fraction);
        },
        geminiKey,
      );
      if (run !== runId.current) return;
      setFoundCount(drafts.length);
      setRows(drafts.length > 0 ? drafts.map(toRow) : [toRow(emptyDraft)]);
      setStep("review");
    } catch (cause) {
      console.error(cause);
      if (run !== runId.current) return;
      const detail = cause instanceof Error ? cause.message : "";
      setError(
        geminiKey.trim() && detail
          ? detail
          : "We couldn't read that photo. Try a clearer image or enable AI Vision below.",
      );
      setStep("pick");
    }
  }

  const invalidCount = rows.filter((row) => {
    const problems = rowProblems(row);
    return problems.subject || problems.time;
  }).length;
  const overlapCount = rows.filter((row, index) => {
    if (rowProblems(row).time) return false;
    const others: Lecture[] = [
      ...existing,
      ...rows
        .filter((other, otherIndex) => otherIndex !== index && !rowProblems(other).time)
        .map((other) => ({ ...other, id: `row-${other.key}`, color: "blue" as const })),
    ];
    return findOverlaps(others, row).length > 0;
  }).length;

  async function confirm() {
    setShowProblems(true);
    if (rows.length === 0 || invalidCount > 0 || saving) return;
    setSaving(true);
    try {
      await lectureStore.createMany(classId, withColors(rows, existing));
      await queryClient.invalidateQueries({ queryKey: ["lectures", classId] });
      await navigate({ to: "/timetable" });
    } catch (cause) {
      console.error(cause);
      setError("Those lectures didn't save. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppHeader>
        <Link to="/timetable" className="import-link" aria-label={t("Back to timetable")}>
          <ArrowLeft size={17} />
          <span>{t("Back to timetable")}</span>
        </Link>
      </AppHeader>
      <main id="main" className="main-content import-page">
        <h1 className="import-title">{t("Import from photo")}</h1>
        <p className="import-lead">
          {step === "review"
            ? t("Check each row against your photo, fix anything that looks off, then confirm.")
            : t(
                "Add lectures to {name} from a photo or screenshot of your timetable. It's read right here on your device; the photo isn't uploaded anywhere.",
                { name: className },
              )}
        </p>
        {error && (
          <p className="form-warning" role="alert">
            <TriangleAlert size={17} /> {error}
          </p>
        )}

        {step === "pick" && (
          <>
            <label className="upload-zone">
              <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
              <span className="empty-icon">
                <ImageUp size={34} strokeWidth={1.6} />
              </span>
              <strong>{t("Choose a timetable photo")}</strong>
              <span>{t("Clear, straight-on photos with printed text work best.")}</span>
            </label>
            <div className="class-card" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="mini-button"
                onClick={() => setShowAiOption((open) => !open)}
              >
                {showAiOption ? "Hide AI Vision settings" : "Use AI Vision (higher accuracy for complex tables)"}
              </button>
              {showAiOption && (
                <div className="form-field" style={{ marginTop: "0.75rem" }}>
                  <label htmlFor="gemini-key">
                    Gemini API Key <small>optional — saved only on this device</small>
                  </label>
                  <input
                    id="gemini-key"
                    type="password"
                    value={geminiKey}
                    placeholder="AIza..."
                    autoComplete="off"
                    onChange={(event) => {
                      setGeminiKey(event.target.value);
                      saveGeminiApiKey(event.target.value);
                    }}
                  />
                </div>
              )}
            </div>
          </>
        )}

        {step === "reading" && (
          <div className="reading-state" role="status" aria-live="polite">
            {imageUrl && <img src={imageUrl} alt="Your timetable photo" />}
            <div className="reading-copy">
              <LoaderCircle size={30} className="spin" />
              <strong>
                {t("Reading your timetable…")} {Math.round(progress * 100)}%
              </strong>
              <span>{t("This can take a little while the first time.")}</span>
              <div
                className="day-progress"
                role="progressbar"
                aria-label={t("Reading progress")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
              >
                <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </div>
            </div>
          </div>
        )}

        {step === "review" && (
          <div className="review-layout">
            <aside className="review-image">
              {imageUrl && <img src={imageUrl} alt="Your timetable photo" />}
              <label className="sheet-button secondary change-photo">
                <input type="file" accept="image/*" className="sr-only" onChange={handleFile} />
                {t("Choose another photo")}
              </label>
            </aside>
            <section className="review-panel" aria-label={t("Review lectures")}>
              <h2>
                {foundCount > 0
                  ? t(foundCount === 1 ? "We found {n} lecture" : "We found {n} lectures", {
                      n: foundCount,
                    })
                  : t("We couldn't spot any lectures")}
              </h2>
              <p className="review-hint">
                {foundCount > 0
                  ? t("Photo reading isn't perfect, so give every cell a quick look.")
                  : t("Type them in below, or try a clearer photo.")}
              </p>
              <ReviewTable
                rows={rows}
                showProblems={showProblems}
                onChange={(key, patch) =>
                  setRows((current) =>
                    current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
                  )
                }
                onRemove={(key) => setRows((current) => current.filter((row) => row.key !== key))}
                onAdd={() => setRows((current) => [...current, toRow(emptyDraft)])}
              />
              {showProblems && invalidCount > 0 && (
                <p className="form-error" role="alert">
                  {invalidCount} {invalidCount === 1 ? "row needs" : "rows need"} a subject and an
                  end time after the start time.
                </p>
              )}
              {showProblems && rows.length === 0 && (
                <p className="form-error" role="alert">
                  {t("Add at least one row to save.")}
                </p>
              )}
              {overlapCount > 0 && (
                <div className="form-warning" role="status">
                  <TriangleAlert size={17} />
                  <span>
                    Heads up: {overlapCount} {overlapCount === 1 ? "row overlaps" : "rows overlap"}{" "}
                    with another lecture on the same day. You can still save.
                  </span>
                </div>
              )}
              <button className="sheet-button confirm-button" onClick={confirm} disabled={saving}>
                <Check size={18} /> {t("Confirm")}
              </button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
