import Link from "next/link";
import type { ReactNode } from "react";
import SiteHeader from "@/components/site-header";
import { requireUser } from "@/lib/auth";

export const instant = false;

type Principle = {
  id: string;
  title: string;
  kitchen: string;
  body: ReactNode;
  bad?: string;
  good?: string;
};

const PRINCIPLES: Principle[] = [
  {
    id: "en-jobb",
    title: "Én skill, én jobb",
    kitchen: "En oppskrift på lasagne, ikke «middager generelt».",
    body: (
      <p>
        En skill skal løse én tydelig oppgave. Blir den stor og dekker mange situasjoner, vet agenten ikke
        når den skal brukes, og den blir vanskelig å teste og vedlikeholde. Del heller opp i flere skills.
      </p>
    ),
    bad: "arkitektur: Hjelper med alt innen arkitektur.",
    good: "adr-skriving: Skriver en ADR etter vår mal.",
  },
  {
    id: "beskrivelse",
    title: "Beskrivelsen er det viktigste du skriver",
    kitchen: "Tittelen i kokeboka avgjør om kokken slår opp oppskriften.",
    body: (
      <>
        <p>
          Agenten leser bare navn og beskrivelse når den skal velge skill. Beskrivelsen må derfor si både{" "}
          <strong>hva</strong> skillen gjør og <strong>når</strong> den skal brukes. Ta med ordene folk
          faktisk bruker når de ber om oppgaven.
        </p>
      </>
    ),
    bad: "Hjelper med dokumentasjon.",
    good:
      "Skriver en arkitekturbeslutning (ADR) etter Sopra Steria-malen. Bruk når noen vil dokumentere et teknisk valg, en beslutning eller nevner ADR.",
  },
  {
    id: "kollega",
    title: "Skriv for en dyktig kollega",
    kitchen: "Kokken kan steke en biff. Fortell hva som er spesielt hos oss.",
    body: (
      <p>
        Agenten kan allerede mye. Bruk plassen på det den ikke vet: vår mal, våre krav, våre ord og våre
        vanlige feil. Ikke forklar det åpenbare, og ikke skriv lange innledninger.
      </p>
    ),
    bad: "En ADR er et dokument som beskriver en beslutning. Beslutninger er viktige fordi …",
    good: "Bruk alltid seksjonene Kontekst, Alternativer, Beslutning og Konsekvenser. Status skal være Foreslått.",
  },
  {
    id: "konkret",
    title: "Vær konkret: steg, maler og eksempler",
    kitchen: "«200 g mel», ikke «litt mel».",
    body: (
      <p>
        Nummererte steg, sjekklister og maler gir likere resultat enn generelle råd. Ett godt eksempel på
        ferdig resultat er ofte verdt mer enn en hel side med forklaring.
      </p>
    ),
    bad: "Skriv en god oppsummering.",
    good: "Oppsummer i maks fem punkter. Start hvert punkt med et verb. Avslutt med «Neste steg».",
  },
  {
    id: "frihet",
    title: "Si hva som er regler og hva som er skjønn",
    kitchen: "Steketid er fast. Krydder etter smak.",
    body: (
      <p>
        Skill mellom det som alltid skal gjøres likt (format, krav, sikkerhet) og det agenten kan vurdere selv.
        Bruk ord som «alltid» og «aldri» bare der det faktisk er absolutt. Forklar gjerne hvorfor en regel finnes,
        da følger agenten den bedre.
      </p>
    ),
  },
  {
    id: "ferdig",
    title: "Beskriv hva «ferdig» betyr",
    kitchen: "Kaken er ferdig når pinnen kommer ren ut.",
    body: (
      <p>
        Gi agenten kvalitetskriterier den kan sjekke seg selv mot før den leverer. Det gjør også testingen enklere,
        fordi testeren vet hva et bestått resultat er.
      </p>
    ),
    good: "Ferdig når: alle fire seksjoner er fylt ut, minst to alternativer er vurdert og konsekvensene er både positive og negative.",
  },
  {
    id: "kort",
    title: "Hold den kort, legg detaljer i egne filer",
    kitchen: "Oppskriften på ett ark. Teknikkene bakerst i boka.",
    body: (
      <p>
        Hold SKILL.md under omtrent 500 linjer. Lange maler, referanselister og eksempler kan ligge i egne filer i
        skill-mappen, og SKILL.md sier når de skal leses. Da bruker agenten bare plass på det som trengs.
      </p>
    ),
  },
  {
    id: "test",
    title: "Test med ekte oppgaver, og forbedre",
    kitchen: "Smak på retten før den står på menyen.",
    body: (
      <p>
        Lag testtilfeller fra virkelige situasjoner, også de vanskelige. Kjør dem i Copilot og se om resultatet blir
        det du forventer. Når noe går galt, rett oppskriften, ikke bare svaret. En skill blir god etter noen runder.
      </p>
    ),
  },
  {
    id: "sikkerhet",
    title: "Ingen hemmeligheter eller kundedata",
    kitchen: "Kokeboka deles med alle på kjøkkenet.",
    body: (
      <p>
        Skills deles i hele organisasjonen og ligger i Git for alltid. Ta aldri med passord, nøkler, personopplysninger,
        kundenavn eller interne tall. Bruk fiktive eksempler.
      </p>
    ),
  },
];

const CHECKLIST = [
  "Skillen løser én tydelig oppgave.",
  "Beskrivelsen sier både hva skillen gjør og når den skal brukes.",
  "Navnet har små bokstaver og bindestrek, for eksempel «adr-skriving».",
  "Stegene er nummerert og konkrete.",
  "Det finnes minst ett eksempel på godt resultat.",
  "Det står hva «ferdig» betyr.",
  "Det er ingen hemmeligheter, persondata eller kundedata.",
  "Testtilfellene dekker både vanlige og vanskelige tilfeller.",
  "Du har kjørt testene selv før du sender til godkjenning.",
];

export default async function BestPracticePage() {
  const user = await requireUser();

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/beste-praksis" />
      <main className="page-wrap guide-page">
        <header className="guide-hero">
          <p className="eyebrow">VEILEDNING / BESTE PRAKSIS</p>
          <h1>Slik lager du en god oppskrift</h1>
          <p className="page-intro">
            En god skill gjør at agenten leverer det samme gode resultatet hver gang. Her er prinsippene vi følger,
            med eksempler på hva som fungerer og hva som ikke gjør det.
          </p>
        </header>

        <div className="guide-layout">
          <nav className="guide-toc" aria-label="Innhold på siden">
            <p>Innhold</p>
            <ol>
              {PRINCIPLES.map((principle) => (
                <li key={principle.id}>
                  <a href={`#${principle.id}`}>{principle.title}</a>
                </li>
              ))}
              <li>
                <a href="#sjekkliste">Sjekkliste</a>
              </li>
            </ol>
          </nav>

          <div className="guide-content">
            {PRINCIPLES.map((principle, index) => (
              <section key={principle.id} id={principle.id} className="principle">
                <span className="flow-number">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h2>{principle.title}</h2>
                  <p className="principle-kitchen">
                    <span aria-hidden="true">🍳</span> {principle.kitchen}
                  </p>
                  {principle.body}
                  {(principle.bad || principle.good) && (
                    <div className="example-pair">
                      {principle.bad && (
                        <div className="example example-bad">
                          <span>Unngå</span>
                          <p>{principle.bad}</p>
                        </div>
                      )}
                      {principle.good && (
                        <div className="example example-good">
                          <span>Bedre</span>
                          <p>{principle.good}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            ))}

            <section id="sjekkliste" className="guide-checklist">
              <h2>Sjekkliste før du sender til godkjenning</h2>
              <ul>
                {CHECKLIST.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <div className="hero-actions">
                <Link className="primary-link" href="/skills/new">
                  Lag ny skill <span aria-hidden="true">+</span>
                </Link>
                <Link className="text-link" href="/regler-og-prosess">
                  Les regler og prosess →
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
