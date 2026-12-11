import Link from "next/link";
import SiteHeader from "@/components/site-header";
import { requireUser } from "@/lib/auth";

export const instant = false;

const LIFECYCLE = [
  { id: "opprette", label: "Opprette", text: "Lag skillen i veiviseren" },
  { id: "teste", label: "Teste", text: "En kollega kjører testene" },
  { id: "godkjenne", label: "Godkjenne", text: "En kollega godkjenner" },
  { id: "bruke", label: "Bruke", text: "Last ned og bruk i Copilot" },
  { id: "redigere", label: "Forbedre", text: "Foreslå endringer" },
  { id: "slette", label: "Slette", text: "Når den ikke trengs lenger" },
];

const ROLES = [
  {
    title: "Forfatter",
    text: "Den som lager eller endrer en skill. Skriver testtilfellene og kan trekke sitt eget forslag.",
  },
  {
    title: "Testansvarlig og godkjenner",
    text: "Hvem som helst unntatt forfatteren. Kjører testene, registrerer resultatet og godkjenner eller avviser.",
  },
  {
    title: "Eier",
    text: "Avdelingen for felles skills, personen selv for personlige skills. Eieren bestemmer hvor skillen hører hjemme.",
  },
];

const RULES = [
  "Alle endringer går via godkjenning. Ingenting publiseres før en annen person har godkjent.",
  "Du kan ikke godkjenne din egen endring.",
  "En skill må ha minst ett testtilfelle, og alle testene må være bestått på den nyeste versjonen før godkjenning.",
  "En skill kan bare ha én endring som venter på godkjenning om gangen.",
  "Personlige skills kan bare endres og slettes av eieren. Felles skills kan alle foreslå endringer i.",
  "Den som avviser en kollegas forslag, må skrive en begrunnelse.",
  "Skills skal ikke inneholde passord, nøkler, personopplysninger eller kundedata.",
  "Alt lagres i Innersource (GitLab), så historikken kan alltid hentes frem igjen.",
];

export default async function RulesPage() {
  const user = await requireUser();

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/regler-og-prosess" />
      <main className="page-wrap guide-page">
        <header className="guide-hero">
          <p className="eyebrow">VEILEDNING / REGLER OG PROSESS</p>
          <h1>Fra idé til oppskrift i kokeboka</h1>
          <p className="page-intro">
            Ingen oppskrift kommer på menyen uten at noen andre har smakt på den. Her ser du hvem som gjør hva, og hva som
            skjer når en skill opprettes, endres, brukes og slettes.
          </p>
        </header>

        <ol className="lifecycle" aria-label="Livsløpet til en skill">
          {LIFECYCLE.map((step, index) => (
            <li key={step.id}>
              <a href={`#${step.id}`}>
                <span className="flow-number">{String(index + 1).padStart(2, "0")}</span>
                <strong>{step.label}</strong>
                <span>{step.text}</span>
              </a>
            </li>
          ))}
        </ol>

        <section className="explain-section" aria-labelledby="roles-title">
          <div className="explain-heading">
            <p className="eyebrow">ROLLER</p>
            <h2 id="roles-title">Hvem gjør hva</h2>
          </div>
          <div className="metaphor-grid roles-grid">
            {ROLES.map((role) => (
              <article key={role.title} className="metaphor-card">
                <h3>{role.title}</h3>
                <p>{role.text}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="process-list">
          <section id="opprette" className="process-step">
            <span className="flow-number">01</span>
            <div>
              <h2>Opprette</h2>
              <ol>
                <li>
                  Trykk <strong>Lag ny skill</strong>. Veiviseren stiller spørsmål steg for steg og setter sammen skillen
                  med samme oppsett som de andre.
                </li>
                <li>
                  Velg eier: <strong>Meg</strong> (personlig skill) eller <strong>avdelingen</strong> (felles skill).
                </li>
                <li>Skriv minst ett testtilfelle: en oppgave og hva et godt svar skal inneholde.</li>
                <li>
                  Trykk <strong>Send til godkjenning</strong>. Skillen lagres som et forslag i Innersource, men er ikke
                  publisert ennå.
                </li>
              </ol>
              <p className="process-note">
                Navnet må være unikt. Felles skills må ha unike navn på tvers av avdelinger.
              </p>
            </div>
          </section>

          <section id="teste" className="process-step">
            <span className="flow-number">02</span>
            <div>
              <h2>Teste</h2>
              <ol>
                <li>
                  En kollega åpner forslaget under <Link href="/godkjenning">Godkjenning</Link>.
                </li>
                <li>
                  For hvert testtilfelle trykker hen <strong>Kopier til Copilot</strong>, limer inn og ser på svaret.
                </li>
                <li>
                  Hen merker hvert tilfelle som <strong>Bestått</strong> eller <strong>Ikke bestått</strong>, med en kort
                  kommentar.
                </li>
              </ol>
              <p className="process-note">
                Testene gjelder den versjonen som ble testet. Endres skillen etterpå, må den testes på nytt.
              </p>
            </div>
          </section>

          <section id="godkjenne" className="process-step">
            <span className="flow-number">03</span>
            <div>
              <h2>Godkjenne eller avvise</h2>
              <ul>
                <li>
                  <strong>Godkjenn</strong> når alle testene er bestått. Skillen publiseres da i Innersource og vises i
                  katalogen.
                </li>
                <li>
                  <strong>Avvis</strong> med en begrunnelse på minst ti tegn, så forfatteren vet hva som må forbedres.
                </li>
                <li>Forfatteren kan selv trekke forslaget så lenge det ikke er godkjent.</li>
              </ul>
            </div>
          </section>

          <section id="bruke" className="process-step">
            <span className="flow-number">04</span>
            <div>
              <h2>Bruke</h2>
              <ol>
                <li>
                  Finn skillen i <Link href="/skills">katalogen</Link>, i <Link href="/organisasjon">organisasjonen</Link>{" "}
                  eller under en kollega.
                </li>
                <li>
                  Trykk <strong>Last ned ZIP</strong> og pakk ut mappen der verktøyet ditt leser skills, for eksempel i
                  prosjektets <code>.github/skills/</code>.
                </li>
                <li>Be agenten om oppgaven med vanlige ord. Den finner skillen selv når beskrivelsen passer.</li>
              </ol>
              <p className="process-note">
                Hent ny versjon fra portalen når skillen er oppdatert. Datoen for siste endring står på skill-siden.
              </p>
            </div>
          </section>

          <section id="redigere" className="process-step">
            <span className="flow-number">05</span>
            <div>
              <h2>Forbedre og redigere</h2>
              <ul>
                <li>
                  Trykk <strong>Rediger</strong> på skill-siden, gjør endringene og oppdater testene.
                </li>
                <li>Endringen går gjennom testing og godkjenning på samme måte som en ny skill.</li>
                <li>
                  Har noen andre endret skillen mens du redigerte, stopper portalen lagringen, så ingen overskriver
                  hverandre.
                </li>
                <li>Personlige skills kan bare redigeres av eieren.</li>
              </ul>
            </div>
          </section>

          <section id="slette" className="process-step">
            <span className="flow-number">06</span>
            <div>
              <h2>Slette</h2>
              <ul>
                <li>
                  Trykk <strong>Slett</strong>, kryss av for at du forstår konsekvensen og skriv navnet på skillen.
                </li>
                <li>Slettingen sendes til godkjenning. Skillen blir liggende til en kollega har godkjent.</li>
                <li>Etter sletting er skillen borte fra portalen, men historikken finnes fortsatt i Innersource.</li>
              </ul>
              <p className="process-note">
                Si gjerne fra til de som bruker skillen før du sletter den. De har kanskje en lokal kopi.
              </p>
            </div>
          </section>
        </div>

        <section className="guide-checklist" aria-labelledby="rules-title">
          <h2 id="rules-title">Reglene kort fortalt</h2>
          <ul>
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <div className="hero-actions">
            <Link className="primary-link" href="/skills/new">
              Lag ny skill <span aria-hidden="true">+</span>
            </Link>
            <Link className="text-link" href="/beste-praksis">
              Les beste praksis →
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
