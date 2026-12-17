import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { useT } from "@/lib/i18n";

export function AppHeader({ children }: { children?: ReactNode }) {
  const t = useT();
  return (
    <header className="app-header">
      <a href="#main" className="skip-link">
        {t("Skip to content")}
      </a>
      <Link to="/" className="brand" aria-label="Aaj Kya Hai? home">
        <span className="brand-mark">
          <BookOpen size={23} />
        </span>
        <span>
          Aaj Kya Hai<span className="brand-question">?</span>
          <small>YOUR DAY, SORTED.</small>
        </span>
      </Link>
      <div className="header-right">{children}</div>
    </header>
  );
}
