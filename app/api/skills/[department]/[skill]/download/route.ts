import { getProject, gitlabProjectApiFetch } from "@/lib/gitlab";
import { getSkill } from "@/lib/skills";
import { requireUser } from "@/lib/auth";

type DownloadContext = {
  params: Promise<{ department: string; skill: string }>;
};

export async function GET(_request: Request, { params }: DownloadContext) {
  await requireUser();
  const rawParams = await params;
  // Eiernøkkelen kan være «@person» og komme URL-kodet.
  const department = decodeURIComponent(rawParams.department);
  const skill = decodeURIComponent(rawParams.skill);

  try {
    const [skillDetails, project] = await Promise.all([
      getSkill(department, skill),
      getProject(),
    ]);

    if (!project.default_branch) {
      return Response.json(
        { error: "GitLab-prosjektet har ingen standardgren konfigurert." },
        { status: 503 }
      );
    }

    const skillFolder = skillDetails.path.slice(0, skillDetails.path.lastIndexOf("/"));
    const query = new URLSearchParams({
      path: skillFolder,
      sha: project.default_branch,
    });
    const archive = await gitlabProjectApiFetch(
      `/repository/archive.zip?${query.toString()}`
    );
    const filename = `${skill}.zip`;

    return new Response(archive.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="skill.zip"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Content-Type": "application/zip",
      },
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Kunne ikke laste ned skillen fra GitLab.";

    return Response.json({ error: message }, { status: 502 });
  }
}