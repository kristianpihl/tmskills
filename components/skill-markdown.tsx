import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Viser markdown med GitHub-utvidelsene (tabeller, sjekklister, gjennomstreking og autolenker),
// slik at skills ser like ut i portalen som i Innersource.
export default function SkillMarkdown({ children }: { children: string }) {
  return <Markdown remarkPlugins={[remarkGfm]}>{children}</Markdown>;
}
