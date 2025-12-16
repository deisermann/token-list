import { z } from 'zod';

export const raciValues = ['A', 'R', 'C', 'I'] as const;
export type RaciValue = (typeof raciValues)[number];

export interface Project {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: string;
  displayName: string;
  title?: string | null;
  email?: string | null;
  avatarSeed: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRole {
  projectId: string;
  roleId: string;
  orderIndex: number;
}

export interface Section {
  id: string;
  projectId: string;
  name: string;
  orderIndex: number;
  collapsed: boolean;
}

export interface WorkItem {
  id: string;
  projectId: string;
  sectionId: string;
  name: string;
  description?: string | null;
  orderIndex: number;
}

export interface RaciAssignment {
  projectId: string;
  workItemId: string;
  roleId: string;
  value: RaciValue | null;
}

export interface ProjectDetail {
  project: Project;
  roles: Role[];
  projectRoles: ProjectRole[];
  sections: Section[];
  workItems: WorkItem[];
  assignments: RaciAssignment[];
}

export const importExportSchema = z.object({
  formatVersion: z.literal(1),
  project: z.object({
    name: z.string(),
    description: z.string().optional()
  }),
  roles: z.array(
    z.object({
      displayName: z.string(),
      title: z.string().optional(),
      email: z.string().optional(),
      avatarSeed: z.string().optional(),
      active: z.boolean().default(true)
    })
  ),
  sections: z.array(
    z.object({
      name: z.string(),
      orderIndex: z.number(),
      collapsed: z.boolean().optional()
    })
  ),
  workItems: z.array(
    z.object({
      sectionIndex: z.number(),
      name: z.string(),
      description: z.string().optional(),
      orderIndex: z.number()
    })
  ),
  assignments: z.array(
    z.object({
      workItemIndex: z.number(),
      roleIndex: z.number(),
      value: z.enum(raciValues).nullable()
    })
  )
});

export type ImportExportShape = z.infer<typeof importExportSchema>;

export interface RaciSummaryPerRole {
  roleId: string;
  counts: Record<RaciValue, number> & { none: number };
}

export interface RaciSummaryPerItem {
  workItemId: string;
  accountable?: string;
  responsible: string[];
}

export interface ValidationIssue {
  workItemId: string;
  missingAccountable: boolean;
  missingResponsible: boolean;
  multipleAccountable: boolean;
}

export interface RendererApi {
  getProjects(): Promise<Project[]>;
  createProject(data: Pick<Project, 'name' | 'description'>): Promise<Project>;
  duplicateProject(projectId: string): Promise<Project>;
  updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'description'>>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  getProjectDetail(projectId: string): Promise<ProjectDetail>;
  setAssignment(data: { projectId: string; workItemId: string; roleId: string; value: RaciValue | null }): Promise<void>;
  getRoles(): Promise<Role[]>;
  createRole(data: Pick<Role, 'displayName' | 'title' | 'email' | 'avatarSeed'>): Promise<Role>;
  updateRole(id: string, patch: Partial<Pick<Role, 'displayName' | 'title' | 'email' | 'active'>>): Promise<Role>;
  setProjectRoles(projectId: string, roleIdsInOrder: string[]): Promise<void>;
  assignRolesToProject(projectId: string, roleIdsInOrder: string[]): Promise<void>;
  createSection(projectId: string, name: string): Promise<Section>;
  renameSection(sectionId: string, name: string): Promise<Section>;
  toggleSection(sectionId: string, collapsed: boolean): Promise<void>;
  reorderSections(projectId: string, orderedSectionIds: string[]): Promise<void>;
  createWorkItem(projectId: string, sectionId: string, name: string): Promise<WorkItem>;
  updateWorkItem(workItemId: string, patch: Partial<Pick<WorkItem, 'name' | 'description'>>): Promise<WorkItem>;
  deleteWorkItem(workItemId: string): Promise<void>;
  duplicateWorkItem(workItemId: string): Promise<WorkItem>;
  reorderWorkItems(projectId: string, sectionId: string, orderedIds: string[]): Promise<void>;
  reorderWorkItemsAcrossSections(projectId: string, sections: { sectionId: string; orderedIds: string[] }[]): Promise<void>;
  exportProjectToJson(projectId: string): Promise<void>;
  importProjectFromJson(): Promise<Project>;
  exportProjectToCsv(projectId: string): Promise<void>;
  getValidation(projectId: string): Promise<ValidationIssue[]>;
  getSummary(projectId: string): Promise<{ perRole: RaciSummaryPerRole[]; perItem: RaciSummaryPerItem[] }>;
}

declare global {
  interface Window {
    raci: RendererApi;
  }
}
