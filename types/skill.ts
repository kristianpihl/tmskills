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
};