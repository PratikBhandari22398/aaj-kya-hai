import { Atom, BookOpen, Braces, MessageCircle, Sigma, Zap, type LucideIcon } from "lucide-react";
import type { Lecture } from "@/data/lectures";

const iconHints: [RegExp, LucideIcon][] = [
  [/math|calculus|algebra|statistic/i, Sigma],
  [/physic|chemis|science/i, Atom],
  [/program|comput|coding|software|data/i, Braces],
  [/electr|circuit/i, Zap],
  [/communicat|english|language|hindi/i, MessageCircle],
];

export function subjectTone(lecture: Pick<Lecture, "color">): string {
  return lecture.color;
}
export function SubjectIcon({
  lecture,
  className = "",
}: {
  lecture: Pick<Lecture, "subject" | "color">;
  className?: string;
}) {
  const Icon = iconHints.find(([pattern]) => pattern.test(lecture.subject))?.[1] ?? BookOpen;
  return (
    <span className={`subject-icon ${subjectTone(lecture)} ${className}`}>
      <Icon aria-hidden="true" strokeWidth={1.8} />
    </span>
  );
}
