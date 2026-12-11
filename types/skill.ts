export type Skill = {
  name: string;
  version?: string;
  description: string;
  compatibility?: string;
  allowedTools?: string[];
  author?: string;
  department: string;
  content: string;
  path: string;
  updatedAt?: string;
  updatedBy?: string;
  createdAt?: string;
  createdBy?: string;
  /** Forfatter fra frontmatter, ellers den som opprettet skillen i GitLab. */
  originalAuthor?: string;
};

export type SkillForEdit = {
  skill: Skill;
  lastCommitId: string;
};

export type SkillUpdate = {
  description: string;
  version: string;
  compatibility: string;
  content: string;
  lastCommitId: string;
};