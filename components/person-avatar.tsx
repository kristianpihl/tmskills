import { avatarColor, initials } from "@/config/people";

// Tegnede avatarer ligger i public/avatars (lages med scripts/generate-avatars.mjs).
// Personer uten tegning får initialer.
const DRAWN = new Set([
  "kristian-pihl-gravdal", "martin-haugen", "jonas-berg", "ole-olsen", "henrik-moe", "sander-lie",
  "thomas-aas", "eirik-dahl", "andreas-holm", "lars-johansen", "petter-foss", "ingrid-solberg",
  "sofie-lunde", "emma-bakke", "nora-strand", "anna-nilsen", "maria-eide", "kari-hansen",
  "silje-vik", "ida-ruud", "camilla-naess", "hanna-lund",
]);

export default function PersonAvatar({
  person,
  size,
}: {
  person: { id: string; name: string };
  size: "small" | "large" | "hero";
}) {
  const className = `avatar avatar-${size}`;
  if (DRAWN.has(person.id)) {
    // eslint-disable-next-line @next/next/no-img-element -- små lokale SVG-filer, trenger ikke bildeoptimalisering
    return <img className={`${className} avatar-image`} src={`/avatars/${person.id}.svg`} alt="" aria-hidden="true" />;
  }
  return (
    <span className={className} style={{ background: avatarColor(person.id) }} aria-hidden="true">
      {initials(person.name)}
    </span>
  );
}
