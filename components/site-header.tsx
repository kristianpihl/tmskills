import Link from "next/link";
import { logout } from "@/lib/auth";
import { avatarColor, initials } from "@/config/people";

const LINKS = [
  { href: "/organisasjon", label: "Organisasjon" },
  { href: "/skills", label: "Skill-katalog" },
  { href: "/beste-praksis", label: "Beste praksis" },
  { href: "/regler-og-prosess", label: "Regler og prosess" },
  { href: "/godkjenning", label: "Godkjenning" },
];

// Hvit toppbar over hele bredden: logo, lenker, «Mine skills» og knappen for å lage en ny skill.
export default function SiteHeader({
  user,
  current,
}: {
  user: { id: string; name: string; role: string };
  current?: string;
}) {
  return (
    <header className="site-topbar">
      <div className="site-topbar-inner">
        <Link href="/" className="brand" aria-label="TM Skills Portal, forsiden">
          <span className="brand-mark" aria-hidden="true">TM</span>
          <span className="brand-name">Skills Portal</span>
        </Link>
        <nav className="site-topbar-nav" aria-label="Hovedmeny">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              className="header-link"
              href={link.href}
              aria-current={current === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="site-topbar-actions">
          <Link className="app-nav-mine" href="/mine-skills" title={`${user.name} / ${user.role}`}>
            <span className="avatar avatar-small" style={{ background: avatarColor(user.id) }} aria-hidden="true">
              {initials(user.name)}
            </span>
            Mine skills
          </Link>
          <Link className="primary-link topbar-cta" href="/skills/new">
            Lag ny skill <span aria-hidden="true">+</span>
          </Link>
          <form action={logout}>
            <button className="logout-button" type="submit">
              Logg ut
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
