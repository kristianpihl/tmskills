import Link from "next/link";
import { skillHref } from "@/lib/owners";
import type { Skill } from "@/types/skill";
import { relativeTime } from "@/components/person-card";

// Kompakt skillkort brukt på avdelings- og personsider.
export default function SkillCard({ skill }: { skill: Skill }) {
  const href = skillHref(skill.ownerKey, skill.slug);
  return (
    <article className="skill-card">
      <div>
        <p className="skill-card-kind">{skill.ownerKind === "person" ? "Personlig skill" : "Felles skill"}</p>
        <h3>
          <Link href={href}>{skill.name}</Link>
        </h3>
        <p className="skill-card-description">{skill.description}</p>
      </div>
      <dl className="skill-card-meta">
        <div>
          <dt>Versjon</dt>
          <dd>{skill.version ?? "Ikke oppgitt"}</dd>
        </div>
        <div>
          <dt>Forfatter</dt>
          <dd>{skill.originalAuthor ?? "Ikke oppgitt"}</dd>
        </div>
        <div>
          <dt>Sist oppdatert</dt>
          <dd>{relativeTime(skill.updatedAt)}</dd>
        </div>
      </dl>
      <Link className="catalog-skill-link" href={href}>
        Les skill <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}
