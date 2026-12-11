import Link from "next/link";
import { logout } from "@/lib/auth";
import { avatarColor, initials } from "@/config/people";

// Felles meny øverst til høyre på alle sider: navigasjon, «Mine skills» og utlogging.
export default function AppHeader({ user }: { user: { id: string; name: string; role: string } }) {
  return (
    <nav className="app-nav" aria-label="Hovedmeny">
      <Link className="app-nav-link" href="/organisasjon">
        Organisasjon
      </Link>
      <Link className="app-nav-link" href="/skills">
        Skill-katalog
      </Link>
      <Link className="app-nav-link" href="/godkjenning">
        Godkjenning
      </Link>
      <Link className="app-nav-mine" href="/mine-skills" title={`${user.name} / ${user.role}`}>
        <span className="avatar avatar-small" style={{ background: avatarColor(user.id) }} aria-hidden="true">
          {initials(user.name)}
        </span>
        Mine skills
      </Link>
      <form action={logout}>
        <button className="logout-button" type="submit">
          Logg ut
        </button>
      </form>
    </nav>
  );
}
