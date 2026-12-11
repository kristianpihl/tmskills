import Link from "next/link";
import { avatarColor, initials, type Person } from "@/config/people";

export type PersonCardData = Person & {
  departmentName: string;
  skillCount?: number;
  updatedAt?: string;
  isMe?: boolean;
};

export function relativeTime(value?: string): string {
  if (!value) return "Ingen ennå";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "I dag";
  if (days === 1) return "I går";
  if (days < 30) return `${days} dager siden`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "1 måned siden" : `${months} måneder siden`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 år siden" : `${years} år siden`;
}

// Personkort i avdelingsoversikten: navn, rolle, når skillene sist ble oppdatert og antall skills.
export default function PersonCard({ person, showDepartment = false }: { person: PersonCardData; showDepartment?: boolean }) {
  const href = `/personer/${encodeURIComponent(person.id)}`;
  return (
    <article className="person-card">
      <div className="person-card-body">
        <div className="person-card-copy">
          <h3>
            <Link href={href}>{person.name}</Link>
            {person.isMe && <span className="person-me">Deg</span>}
          </h3>
          <p className="person-title">{person.title}</p>
          {showDepartment && <p className="person-department">{person.departmentName}</p>}
          {person.skillCount !== undefined && (
            <p className="person-updated">
              Skills sist oppdatert:
              <br />
              <strong>{relativeTime(person.updatedAt)}</strong>
            </p>
          )}
        </div>
        <span className="avatar avatar-large" style={{ background: avatarColor(person.id) }} aria-hidden="true">
          {initials(person.name)}
        </span>
      </div>
      <div className="person-card-footer">
        <span className="person-count">
          {person.skillCount === undefined
            ? ""
            : person.skillCount === 1
              ? "1 skill"
              : `${person.skillCount} skills`}
        </span>
        <Link className="person-button" href={href}>
          Se skills
        </Link>
      </div>
    </article>
  );
}
