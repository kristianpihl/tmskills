import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/site-header";
import SkillCard from "@/components/skill-card";
import { departmentName, unitPath } from "@/config/organization";
import { avatarColor, getPerson, initials } from "@/config/people";
import { requireUser } from "@/lib/auth";
import { personKey } from "@/lib/owners";
import { getSkillsByOwner } from "@/lib/skills";
import type { Skill } from "@/types/skill";

export const instant = false;

export default async function PersonPage({ params }: PageProps<"/personer/[id]">) {
  const user = await requireUser();
  const { id: rawId } = await params;
  const person = getPerson(decodeURIComponent(rawId));
  if (!person) notFound();

  const isMe = person.id === user.id;
  const trail = unitPath(person.department);
  const departmentHref = `/organisasjon/${encodeURIComponent(person.department)}`;

  let skills: Skill[] = [];
  let errorMessage: string | null = null;
  try {
    skills = await getSkillsByOwner(personKey(person.id));
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Vi fikk ikke hentet skillene fra GitLab.";
  }

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/organisasjon" />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            <Link className="back-link" href={departmentHref}>
              <span aria-hidden="true">←</span> {departmentName(person.department)}
            </Link>
          </div>
          <nav className="breadcrumbs" aria-label="Plassering i organisasjonen">
            <ol>
              {trail.map((unit, index) => (
                <li key={unit.id}>
                  <Link href={index === 0 ? "/organisasjon" : `/organisasjon/${encodeURIComponent(unit.id)}`}>{unit.name}</Link>
                </li>
              ))}
              <li>
                <span aria-current="page">{person.name}</span>
              </li>
            </ol>
          </nav>
          <div className="person-hero">
            <span className="avatar avatar-hero" style={{ background: avatarColor(person.id) }} aria-hidden="true">
              {initials(person.name)}
            </span>
            <div>
              <p className="eyebrow">{isMe ? "MINE SKILLS" : "PERSONLIGE SKILLS"}</p>
              <h1>{person.name}</h1>
              <p className="page-intro">
                {person.title} · <Link href={departmentHref}>{departmentName(person.department)}</Link>
              </p>
            </div>
          </div>
        </header>

        <div className="review-layout">
          <div className="section-heading-row">
            <p className="editor-help">
              {isMe
                ? "Dette er dine personlige skills. Bare du kan endre dem, men alle kan se og laste dem ned."
                : `Personlige skills som ${person.name} har laget. Avdelingens felles skills finner du under ${departmentName(person.department)}.`}
            </p>
            <div className="skill-actions section-actions">
              {isMe && (
                <Link className="primary-link" href={`/skills/new?eier=${encodeURIComponent(personKey(person.id))}`}>
                  Lag ny skill <span aria-hidden="true">+</span>
                </Link>
              )}
              <Link className="secondary-link" href={`${departmentHref}?vis=felles`}>
                Felles skills for {departmentName(person.department)}
              </Link>
            </div>
          </div>

          {errorMessage ? (
            <section className="notice notice-error" role="alert">
              <span className="notice-mark" aria-hidden="true">!</span>
              <div>
                <h2>Kunne ikke hente skillene</h2>
                <p>{errorMessage}</p>
              </div>
            </section>
          ) : skills.length ? (
            <div className="skill-card-grid">
              {skills.map((skill) => (
                <SkillCard key={skill.path} skill={skill} />
              ))}
            </div>
          ) : (
            <section className="empty-state">
              <h2>{isMe ? "Du har ingen personlige skills ennå" : `${person.name} har ingen personlige skills ennå`}</h2>
              <p>
                {isMe
                  ? "En personlig skill er en arbeidsmåte du bruker selv, for eksempel hvordan du skriver statusrapporter eller forbereder kundemøter."
                  : "Når personen lager en skill, vises den her."}
              </p>
              {isMe && (
                <Link className="primary-link" href={`/skills/new?eier=${encodeURIComponent(personKey(person.id))}`}>
                  Lag din første skill <span aria-hidden="true">+</span>
                </Link>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
