import { createFileRoute, Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Copy, Link2, Send } from "lucide-react";
import { shareMessage, whatsappLink } from "@/lib/share";
import { AppHeader } from "@/components/app-header";
import { ClassOnboarding } from "@/components/classes/class-onboarding";
import { RouteError, RouteNotFound } from "@/components/route-error";
import {
  classStore,
  joinLink,
  pickActiveClass,
  readActiveClassId,
  writeActiveClassId,
  type ClassMembership,
  type ClassRole,
} from "@/data/classes";
import { classesQuery, membersQuery, profileNameQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/class")({
  loader: async ({ context }) => {
    const [classes] = await Promise.all([
      context.queryClient.ensureQueryData(classesQuery(context.user.id)),
      context.queryClient.ensureQueryData(profileNameQuery(context.user.id)),
    ]);
    const active = pickActiveClass(classes, readActiveClassId());
    if (active) await context.queryClient.ensureQueryData(membersQuery(active.id));
  },
  head: () => ({
    meta: [
      { title: "Your class — Aaj Kya Hai?" },
      { name: "description", content: "Share your class join code and manage who can edit." },
      { property: "og:title", content: "Your class — Aaj Kya Hai?" },
      { property: "og:description", content: "Share your class join code and manage who can edit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ClassPage,
});

const roleLabels: Record<ClassRole, string> = { owner: "Creator", admin: "Admin", member: "Member" };

function ClassPage() {
  const t = useT();
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: classes } = useSuspenseQuery(classesQuery(user.id));
  const [preferredId, setPreferredId] = useState(readActiveClassId);
  const active = pickActiveClass(classes, preferredId);

  function open(id: string) {
    writeActiveClassId(id);
    setPreferredId(id);
    void queryClient.invalidateQueries({ queryKey: ["classes"] });
  }

  return (
    <div className="app-shell">
      <AppHeader>
        <Link to="/timetable" className="import-link" aria-label={t("Back to timetable")}>
          <ArrowLeft size={17} />
          <span>{t("Back to timetable")}</span>
        </Link>
      </AppHeader>
      <main id="main" className="main-content class-page">
        <h1 className="import-title">{t("Your class")}</h1>
        <ProfileName userId={user.id} />
        {active && (
          <Suspense fallback={<div className="schedule-skeleton" />}>
            <ActiveClass key={active.id} klass={active} userId={user.id} />
          </Suspense>
        )}
        {classes.length > 1 && (
          <section className="class-card">
            <h2>{t("Your other classes")}</h2>
            <ul className="member-list">
              {classes
                .filter((item) => item.id !== active?.id)
                .map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>{t(roleLabels[item.role])}</span>
                    </div>
                    <button className="mini-button" onClick={() => open(item.id)}>
                      {t("Open")}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}
        <h2 className="class-subtitle">{active ? t("Create or join another class") : t("Get started")}</h2>
        <ClassOnboarding localCount={0} onReady={open} />
      </main>
    </div>
  );
}

function ProfileName({ userId }: { userId: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: saved } = useSuspenseQuery(profileNameQuery(userId));
  const [name, setName] = useState(saved);
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return setState("error");
    try {
      await classStore.setDisplayName(userId, name);
      await queryClient.invalidateQueries({ queryKey: ["profile-name", userId] });
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      setState("saved");
    } catch {
      setState("error");
    }
  }

  return (
    <form className="class-card name-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="display-name">{t("Your name, as classmates see it")}</label>
        <input
          id="display-name"
          value={name}
          maxLength={60}
          onChange={(event) => {
            setName(event.target.value);
            setState("idle");
          }}
        />
      </div>
      <button type="submit" className="mini-button">
        {t("Save name")}
      </button>
      {state === "saved" && (
        <p className="export-done" role="status">
          {t("Name saved.")}
        </p>
      )}
      {state === "error" && (
        <p className="form-error" role="alert">
          {t("Enter a name, then try again.")}
        </p>
      )}
    </form>
  );
}

function ActiveClass({ klass, userId }: { klass: ClassMembership; userId: string }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: members } = useSuspenseQuery(membersQuery(klass.id));
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [newName, setNewName] = useState(klass.name);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOwner = klass.role === "owner";
  const link = joinLink(window.location.origin, klass.joinCode);

  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onMutate: () => setError(null),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["members", klass.id] }),
        queryClient.invalidateQueries({ queryKey: ["classes"] }),
      ]),
    onError: () => setError(t("That didn't work. Check your connection and try again.")),
  });

  async function copy(kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(kind === "code" ? klass.joinCode : link);
      setCopied(kind);
    } catch {
      setError(t("Copying isn't available here. Select the text and copy it yourself."));
    }
  }

  return (
    <>
      <section className="class-card">
        <p className="eyebrow">{t(roleLabels[klass.role]).toUpperCase()}</p>
        <h2>{klass.name}</h2>
        <p className="class-note">
          {klass.role === "member"
            ? t("You can see this timetable. Only the creator and admins can change it.")
            : t("You can edit this timetable. Changes show up for everyone in the class.")}
        </p>
        <div className="share-box">
          <div>
            <span>{t("Join code")}</span>
            <strong className="join-code">{klass.joinCode}</strong>
          </div>
          <div className="share-actions">
            <button className="mini-button" onClick={() => void copy("code")}>
              {copied === "code" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "code" ? t("Copied") : t("Copy code")}
            </button>
            <button className="mini-button" onClick={() => void copy("link")}>
              {copied === "link" ? <Check size={15} /> : <Link2 size={15} />}
              {copied === "link" ? t("Copied") : t("Copy link")}
            </button>
          </div>
          <a
            className="sheet-button whatsapp-button"
            href={whatsappLink(shareMessage(klass.name, klass.joinCode, window.location.origin))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Send size={17} /> {t("Share with your class")}
          </a>
          <p className="share-link">{link}</p>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {klass.role === "member" &&
          (klass.adminRequested ? (
            <p className="export-done" role="status">
              {t("You asked to edit. The class creator will see your request.")}
            </p>
          ) : (
            <button
              className="mini-button"
              onClick={() => change.mutate(() => classStore.requestAdmin(klass.id))}
            >
              {t("Ask to edit this timetable")}
            </button>
          ))}
      </section>

      <section className="class-card">
        <h2>
          {t("Members")} <span className="day-count">{members.length}</span>
        </h2>
        <ul className="member-list">
          {members.map((member) => (
            <li key={member.userId}>
              <div>
                <strong>
                  {member.name}
                  {member.userId === userId && ` (${t("you")})`}
                </strong>
                <span>
                  {t(roleLabels[member.role])}
                  {member.adminRequested && ` · ${t("asked to edit")}`}
                </span>
              </div>
              {isOwner && member.role !== "owner" && (
                <div className="member-actions">
                  {member.adminRequested ? (
                    <>
                      <button
                        className="mini-button primary"
                        aria-label={`Approve ${member.name} as admin`}
                        onClick={() =>
                          change.mutate(() => classStore.setRole(klass.id, member.userId, "admin"))
                        }
                      >
                        {t("Approve")}
                      </button>
                      <button
                        className="mini-button"
                        aria-label={`Decline ${member.name}'s request`}
                        onClick={() =>
                          change.mutate(() => classStore.setRole(klass.id, member.userId, "member"))
                        }
                      >
                        {t("Decline")}
                      </button>
                    </>
                  ) : (
                    <button
                      className="mini-button"
                      aria-label={
                        member.role === "admin"
                          ? `Remove ${member.name} as admin`
                          : `Make ${member.name} an admin`
                      }
                      onClick={() =>
                        change.mutate(() =>
                          classStore.setRole(
                            klass.id,
                            member.userId,
                            member.role === "admin" ? "member" : "admin",
                          ),
                        )
                      }
                    >
                      {member.role === "admin" ? t("Remove admin") : t("Make admin")}
                    </button>
                  )}
                  <button
                    className="mini-button danger"
                    aria-label={`Remove ${member.name} from the class`}
                    onClick={() =>
                      change.mutate(() => classStore.removeMember(klass.id, member.userId))
                    }
                  >
                    {t("Remove")}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="class-card">
        {isOwner && (
          <form
            className="name-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (newName.trim()) change.mutate(() => classStore.rename(klass.id, newName));
            }}
          >
            <div className="form-field">
              <label htmlFor="rename-class">{t("Class name")}</label>
              <input
                id="rename-class"
                value={newName}
                maxLength={60}
                onChange={(event) => setNewName(event.target.value)}
              />
            </div>
            <button type="submit" className="mini-button">
              {t("Rename")}
            </button>
          </form>
        )}
        {confirming ? (
          <div className="delete-confirm" role="alert">
            <p>
              {isOwner
                ? t("Delete {name} for everyone? Its timetable can't be brought back.", {
                    name: klass.name,
                  })
                : t("Leave {name}? You'll need the join code to come back.", { name: klass.name })}
            </p>
            <div className="sheet-actions">
              <button className="sheet-button secondary" onClick={() => setConfirming(false)}>
                {t("Cancel")}
              </button>
              <button
                className="sheet-button danger"
                onClick={() =>
                  change.mutate(() =>
                    isOwner ? classStore.remove(klass.id) : classStore.removeMember(klass.id, userId),
                  )
                }
              >
                {isOwner ? t("Yes, delete class") : t("Yes, leave")}
              </button>
            </div>
          </div>
        ) : (
          <button className="mini-button danger" onClick={() => setConfirming(true)}>
            {isOwner ? t("Delete this class") : t("Leave this class")}
          </button>
        )}
      </section>
    </>
  );
}
