import Link from "next/link";
import { requireUser } from "@/lib/auth";
import SiteHeader from "@/components/site-header";

export const instant = false;

const METAPHOR = [
  {
    icon: "👩‍🍳",
    kitchen: "Kokken",
    ai: "AI-agenten",
    text: "Copilot eller en annen agent. Dyktig og rask, men kjenner ikke våre retter og vår standard før noen viser den.",
  },
  {
    icon: "📖",
    kitchen: "Oppskriften",
    ai: "Skillen",
    text: "En SKILL.md-fil som beskriver steg for steg hvordan vi gjør en bestemt jobb, og hva et godt resultat er.",
  },
  {
    icon: "🧾",
    kitchen: "Bestillingen",
    ai: "Oppgaven din",
    text: "Det du ber agenten om, for eksempel «Skriv en ADR for valg av database».",
  },
  {
    icon: "🧂",
    kitchen: "Råvarene",
    ai: "Konteksten",
    text: "Filene, notatene og koden agenten får jobbe med. Oppskriften sier hvordan de skal brukes.",
  },
];

const FLOW = [
  {
    title: "Du bestiller",
    text: "Du ber agenten om noe, med vanlige ord.",
    example: "«Lag en ADR for valg av database»",
  },
  {
    title: "Kokken blar i kokeboka",
    text: "Agenten leser bare navnet og beskrivelsen til hver skill. Det går raskt og tar lite plass.",
    example: "adr-skriving: «Bruk når en arkitekturbeslutning skal dokumenteres …»",
  },
  {
    title: "Kokken leser oppskriften",
    text: "Når en beskrivelse passer, henter agenten hele skillen med regler, maler og eksempler.",
    example: "Henter SKILL.md for adr-skriving",
  },
  {
    title: "Retten serveres",
    text: "Agenten følger oppskriften. Resultatet holder samme standard uansett hvem som bestiller.",
    example: "Ferdig ADR med kontekst, alternativer og konsekvenser",
  },
];

export default async function Home() {
  const user = await requireUser();

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/" />

      <main className="home-page">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="hero-copy">
            <p className="eyebrow">TM SKILLS / HVA ER EN SKILL?</p>
            <h1 id="home-title">
              Agenten er kokken.
              <br />
              <span>Skillen er oppskriften.</span>
            </h1>
            <p className="hero-description">
              En AI-agent kan lage nesten hva som helst, men den vet ikke hvordan <em>vi</em> gjør det.
              En skill er oppskriften som lærer agenten vår måte å jobbe på, slik at resultatet blir
              like godt hver gang og for alle.
            </p>
            <div className="hero-actions">
              <Link className="primary-link" href="/skills">
                Se skill-katalogen <span aria-hidden="true">→</span>
              </Link>
              <a className="text-link" href="#hva-er-en-skill">
                Forklar meg mer ↓
              </a>
            </div>
          </div>

          <aside className="recipe-card" aria-label="Eksempel: en skill skrevet som en oppskrift">
            <div className="recipe-card-top">
              <span>OPPSKRIFT</span>
              <span>SKILL.md</span>
            </div>
            <h2>ADR-skriving</h2>
            <p className="recipe-when">
              <strong>Brukes når:</strong> en arkitekturbeslutning skal dokumenteres.
            </p>
            <div className="recipe-columns">
              <div>
                <h3>Du trenger</h3>
                <ul>
                  <li>Beslutningen som skal tas</li>
                  <li>Alternativene som er vurdert</li>
                  <li>Krav og begrensninger</li>
                </ul>
              </div>
              <div>
                <h3>Slik gjør du</h3>
                <ol>
                  <li>Beskriv konteksten</li>
                  <li>Sammenlign alternativene</li>
                  <li>Begrunn valget</li>
                  <li>List konsekvensene</li>
                </ol>
              </div>
            </div>
            <p className="recipe-done">
              <strong>Ferdig når:</strong> en ny kollega forstår hvorfor valget ble tatt.
            </p>
          </aside>
        </section>

        <section id="hva-er-en-skill" className="explain-section" aria-labelledby="metaphor-title">
          <div className="explain-heading">
            <p className="eyebrow">01 / BILDET</p>
            <h2 id="metaphor-title">Tenk på et restaurantkjøkken</h2>
            <p>
              En flink kokk kan lage mye, men på en restaurant skal retten smake likt hver gang. Derfor
              har kjøkkenet en kokebok. Slik er det med AI-agenter og skills også.
            </p>
          </div>
          <div className="metaphor-grid">
            {METAPHOR.map((item) => (
              <article key={item.kitchen} className="metaphor-card">
                <span className="metaphor-icon" aria-hidden="true">{item.icon}</span>
                <p className="metaphor-pair">
                  <span>{item.kitchen}</span>
                  <span aria-hidden="true">=</span>
                  <strong>{item.ai}</strong>
                </p>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="explain-section" aria-labelledby="flow-title">
          <div className="explain-heading">
            <p className="eyebrow">02 / SLIK FUNGERER DET</p>
            <h2 id="flow-title">Fra bestilling til ferdig rett</h2>
            <p>
              Agenten leser ikke hele kokeboka hver gang. Den skummer titlene og slår bare opp oppskriften
              som passer. Derfor er det viktig at hver skill har en god beskrivelse.
            </p>
          </div>
          <ol className="flow-steps">
            {FLOW.map((step, index) => (
              <li key={step.title} className="flow-step">
                <span className="flow-number">{String(index + 1).padStart(2, "0")}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <code>{step.example}</code>
              </li>
            ))}
          </ol>
        </section>

        <section className="explain-section" aria-labelledby="why-title">
          <div className="explain-heading">
            <p className="eyebrow">03 / HVORFOR</p>
            <h2 id="why-title">Med og uten oppskrift</h2>
          </div>
          <div className="compare-grid">
            <div className="compare-card compare-without">
              <h3>Uten skill</h3>
              <ul>
                <li>Agenten improviserer, og resultatet varierer.</li>
                <li>Hver person skriver sine egne lange prompter.</li>
                <li>God praksis blir sittende i hodet på noen få.</li>
                <li>Nye kolleger må finne ut av alt selv.</li>
              </ul>
            </div>
            <div className="compare-card compare-with">
              <h3>Med skill</h3>
              <ul>
                <li>Agenten følger vår standard og våre maler.</li>
                <li>Du ber om oppgaven med vanlige ord.</li>
                <li>God praksis deles og forbedres av mange.</li>
                <li>Nye kolleger leverer på nivå fra dag én.</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="explain-section" aria-labelledby="books-title">
          <div className="explain-heading">
            <p className="eyebrow">04 / TO KOKEBØKER</p>
            <h2 id="books-title">Felles skills og personlige skills</h2>
          </div>
          <div className="compare-grid">
            <Link className="book-card" href="/organisasjon">
              <span className="book-label">Avdelingens kokebok</span>
              <h3>Felles skills</h3>
              <p>
                Laget av avdelingen og viser hvordan hele avdelingen jobber. Alle kan foreslå forbedringer,
                og endringer godkjennes av en kollega.
              </p>
              <span className="book-link">Finn avdelingen din →</span>
            </Link>
            <Link className="book-card" href="/mine-skills">
              <span className="book-label">Din egen notatbok</span>
              <h3>Personlige skills</h3>
              <p>
                Dine egne arbeidsmåter, for eksempel hvordan du forbereder kundemøter. Andre kan se og låne
                dem, men bare du kan endre dem.
              </p>
              <span className="book-link">Gå til Mine skills →</span>
            </Link>
          </div>
        </section>

        <section className="home-links" aria-label="Lær mer">
          <article className="home-link-item">
            <span className="item-number">01</span>
            <div>
              <h2>Beste praksis</h2>
              <p>Hva som skiller en god oppskrift fra en dårlig, med eksempler og sjekkliste.</p>
            </div>
            <Link href="/beste-praksis" aria-label="Gå til beste praksis">↗</Link>
          </article>
          <article className="home-link-item">
            <span className="item-number">02</span>
            <div>
              <h2>Regler og prosess</h2>
              <p>Slik opprettes, testes, godkjennes, brukes og slettes skills.</p>
            </div>
            <Link href="/regler-og-prosess" aria-label="Gå til regler og prosess">↗</Link>
          </article>
          <article className="home-link-item">
            <span className="item-number">03</span>
            <div>
              <h2>Organisasjon</h2>
              <p>Finn avdelinger, kolleger og skillsene deres.</p>
            </div>
            <Link href="/organisasjon" aria-label="Gå til organisasjonen">↗</Link>
          </article>
        </section>

        <footer className="site-footer">
          <span>TM SKILLS PORTAL</span>
          <Link className="text-link" href="/status">Prosjektstatus</Link>
        </footer>
      </main>
    </div>
  );
}
