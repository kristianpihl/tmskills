import Link from "next/link";
import { logout, requireUser } from "@/lib/auth";

export const instant = false;

export default async function Home() {
  const user = await requireUser();

  return (
    <main className="home-page">
      <header className="site-header">
        <Link href="/" className="brand" aria-label="TM Skills Portal, forsiden">
          <span className="brand-mark" aria-hidden="true">TM</span>
          <span className="brand-name">Skills Portal</span>
        </Link>
        <nav aria-label="Hovedmeny">
          <Link className="header-link" href="/organisasjon">Organisasjon</Link>
          <Link className="header-link" href="/mine-skills">Mine skills</Link>
          <Link className="header-link" href="/skills">Skills</Link>
          <Link className="header-link" href="/status">Prosjektstatus</Link>
          <span className="session-user">{user.name} <span>/ {user.role}</span></span>
          <form action={logout}>
            <button className="logout-button" type="submit">Logg ut</button>
          </form>
        </nav>
      </header>

      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="eyebrow">TM SKILLS / INTERN PORTAL</p>
          <h1 id="home-title">Kunnskap i arbeid.<br /><span>Ferdigheter i utvikling.</span></h1>
          <p className="hero-description">
            Velkommen til TM Skills Portal, det interne samlingspunktet for
            læring, utvikling og prosjektarbeid.
          </p>
          <Link className="primary-link" href="/status">
            Se prosjektstatus <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="hero-aside" aria-label="Portaloversikt">
          <div className="aside-topline"><span>TM</span><span>01 / 04</span></div>
          <div className="aside-graphic" aria-hidden="true">
            <div className="graphic-ring graphic-ring-one" />
            <div className="graphic-ring graphic-ring-two" />
            <div className="graphic-core">SKILLS<br />IN MOTION</div>
            <span className="graphic-label graphic-label-top">LÆRING</span>
            <span className="graphic-label graphic-label-bottom">SAMARBEID</span>
          </div>
          <p>En felles retning for små steg og store muligheter.</p>
        </div>
      </section>

      <section className="home-links" aria-label="Portalinnhold">
        <article className="home-link-item">
          <span className="item-number">01</span>
          <div>
            <h2>Prosjektstatus</h2>
            <p>Følg aktivitet og grunnleggende informasjon fra GitLab.</p>
          </div>
          <Link href="/status" aria-label="Gå til prosjektstatus">↗</Link>
        </article>
        <article className="home-link-item home-link-muted">
          <span className="item-number">02</span>
          <div>
            <h2>Kompetanse og læring</h2>
            <p>Ressurser og læringsinnhold samles her etter hvert.</p>
          </div>
          <span className="coming-soon">Kommer</span>
        </article>
        <article className="home-link-item home-link-muted">
          <span className="item-number">03</span>
          <div>
            <h2>Verktøy og ressurser</h2>
            <p>Nyttige lenker og arbeidsverktøy på ett sted.</p>
          </div>
          <span className="coming-soon">Kommer</span>
        </article>
      </section>

      <footer className="site-footer">
        <span>TM SKILLS PORTAL</span>
        <span>Bygget for læring i fellesskap</span>
      </footer>
    </main>
  );
}