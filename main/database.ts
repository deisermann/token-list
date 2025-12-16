import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import { app } from 'electron';
import { randomUUID } from 'crypto';
import {
  ImportExportShape,
  Project,
  ProjectDetail,
  ProjectRole,
  RaciAssignment,
  Section,
  WorkItem,
  importExportSchema,
  raciValues,
  Role,
  ValidationIssue,
  RaciSummaryPerItem,
  RaciSummaryPerRole
} from '../shared/types';

const DB_NAME = 'raci-pro.db';

export class RaciDatabase {
  private db: Database.Database;

  constructor() {
    const dbPath = path.join(app.getPath('userData'), DB_NAME);
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.ensureSchema();
    this.seedIfEmpty();
  }

  private ensureSchema() {
    const userVersion = this.db.pragma('user_version', { simple: true }) as number;
    if (userVersion === 0) {
      this.db.exec(`
        BEGIN;
        CREATE TABLE projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );
        CREATE TABLE roles (
          id TEXT PRIMARY KEY,
          displayName TEXT NOT NULL,
          title TEXT,
          email TEXT,
          avatarSeed TEXT NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );
        CREATE TABLE project_roles (
          projectId TEXT NOT NULL,
          roleId TEXT NOT NULL,
          orderIndex INTEGER NOT NULL,
          PRIMARY KEY(projectId, roleId),
          FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE,
          FOREIGN KEY(roleId) REFERENCES roles(id) ON DELETE CASCADE
        );
        CREATE TABLE sections (
          id TEXT PRIMARY KEY,
          projectId TEXT NOT NULL,
          name TEXT NOT NULL,
          orderIndex INTEGER NOT NULL,
          collapsed INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE
        );
        CREATE TABLE work_items (
          id TEXT PRIMARY KEY,
          projectId TEXT NOT NULL,
          sectionId TEXT NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          orderIndex INTEGER NOT NULL,
          FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE,
          FOREIGN KEY(sectionId) REFERENCES sections(id) ON DELETE CASCADE
        );
        CREATE TABLE raci_assignments (
          projectId TEXT NOT NULL,
          workItemId TEXT NOT NULL,
          roleId TEXT NOT NULL,
          value TEXT,
          PRIMARY KEY(projectId, workItemId, roleId),
          FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE,
          FOREIGN KEY(workItemId) REFERENCES work_items(id) ON DELETE CASCADE,
          FOREIGN KEY(roleId) REFERENCES roles(id) ON DELETE CASCADE
        );
        CREATE INDEX idx_sections_project ON sections(projectId);
        CREATE INDEX idx_work_items_project ON work_items(projectId);
        CREATE INDEX idx_work_items_section ON work_items(sectionId);
        CREATE INDEX idx_assignments_work_item ON raci_assignments(workItemId);
        CREATE INDEX idx_assignments_role ON raci_assignments(roleId);
        PRAGMA user_version = 1;
        COMMIT;
      `);
    }
  }

  private seedIfEmpty() {
    const count = this.db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number };
    if (count.count > 0) return;
    const now = new Date().toISOString();
    const projectId = randomUUID();
    const insertProject = this.db.prepare(
      'INSERT INTO projects (id, name, description, createdAt, updatedAt) VALUES (@id, @name, @description, @createdAt, @updatedAt)'
    );
    insertProject.run({ id: projectId, name: 'Website Relaunch', description: 'Sample RACI plan', createdAt: now, updatedAt: now });

    const roles: Role[] = [
      { id: randomUUID(), displayName: 'Project Manager', title: 'PM', email: null, avatarSeed: 'PM', active: true, createdAt: now, updatedAt: now },
      { id: randomUUID(), displayName: 'Designer', title: 'UX', email: null, avatarSeed: 'DG', active: true, createdAt: now, updatedAt: now },
      { id: randomUUID(), displayName: 'Engineer', title: 'FE Dev', email: null, avatarSeed: 'EN', active: true, createdAt: now, updatedAt: now },
      { id: randomUUID(), displayName: 'QA Lead', title: 'QA', email: null, avatarSeed: 'QA', active: true, createdAt: now, updatedAt: now }
    ];
    const insertRole = this.db.prepare(
      'INSERT INTO roles (id, displayName, title, email, avatarSeed, active, createdAt, updatedAt) VALUES (@id, @displayName, @title, @email, @avatarSeed, @active, @createdAt, @updatedAt)'
    );
    roles.forEach((r) => insertRole.run(r));

    const insertProjectRole = this.db.prepare(
      'INSERT INTO project_roles (projectId, roleId, orderIndex) VALUES (@projectId, @roleId, @orderIndex)'
    );
    roles.forEach((r, idx) => insertProjectRole.run({ projectId, roleId: r.id, orderIndex: idx }));

    const sections: Section[] = [
      { id: randomUUID(), projectId, name: 'Planning', orderIndex: 0, collapsed: false },
      { id: randomUUID(), projectId, name: 'Execution', orderIndex: 1, collapsed: false }
    ];
    const insertSection = this.db.prepare('INSERT INTO sections (id, projectId, name, orderIndex, collapsed) VALUES (@id, @projectId, @name, @orderIndex, @collapsed)');
    sections.forEach((s) => insertSection.run(s));

    const workItems: WorkItem[] = [
      { id: randomUUID(), projectId, sectionId: sections[0].id, name: 'Define scope', description: null, orderIndex: 0 },
      { id: randomUUID(), projectId, sectionId: sections[0].id, name: 'Approve budget', description: null, orderIndex: 1 },
      { id: randomUUID(), projectId, sectionId: sections[1].id, name: 'Develop UI', description: null, orderIndex: 0 },
      { id: randomUUID(), projectId, sectionId: sections[1].id, name: 'Test release', description: null, orderIndex: 1 }
    ];
    const insertWorkItem = this.db.prepare(
      'INSERT INTO work_items (id, projectId, sectionId, name, description, orderIndex) VALUES (@id, @projectId, @sectionId, @name, @description, @orderIndex)'
    );
    workItems.forEach((w) => insertWorkItem.run(w));

    const insertAssignment = this.db.prepare(
      'INSERT INTO raci_assignments (projectId, workItemId, roleId, value) VALUES (@projectId, @workItemId, @roleId, @value)'
    );
    insertAssignment.run({ projectId, workItemId: workItems[0].id, roleId: roles[0].id, value: 'A' });
    insertAssignment.run({ projectId, workItemId: workItems[0].id, roleId: roles[1].id, value: 'R' });
    insertAssignment.run({ projectId, workItemId: workItems[2].id, roleId: roles[2].id, value: 'A' });
    insertAssignment.run({ projectId, workItemId: workItems[2].id, roleId: roles[1].id, value: 'R' });
  }

  getProjects(): Project[] {
    return this.db.prepare('SELECT * FROM projects ORDER BY datetime(createdAt) DESC').all() as Project[];
  }

  createProject(data: { name: string; description?: string }): Project {
    const now = new Date().toISOString();
    const project: Project = {
      id: randomUUID(),
      name: data.name,
      description: data.description,
      createdAt: now,
      updatedAt: now
    };
    this.db
      .prepare('INSERT INTO projects (id, name, description, createdAt, updatedAt) VALUES (@id, @name, @description, @createdAt, @updatedAt)')
      .run(project);
    return project;
  }

  duplicateProject(projectId: string): Project {
    const detail = this.getProjectDetail(projectId);
    const now = new Date().toISOString();
    const newProject: Project = {
      id: randomUUID(),
      name: `${detail.project.name} Copy`,
      description: detail.project.description,
      createdAt: now,
      updatedAt: now
    };
    const sectionMap = new Map<string, string>();
    const workMap = new Map<string, string>();

    const tx = this.db.transaction(() => {
      this.db
        .prepare('INSERT INTO projects (id, name, description, createdAt, updatedAt) VALUES (@id, @name, @description, @createdAt, @updatedAt)')
        .run(newProject);
      detail.roles.forEach((r) => {
        const existing = this.db.prepare('SELECT * FROM roles WHERE id = ?').get(r.id) as Role | undefined;
        if (!existing) {
          this.db
            .prepare('INSERT INTO roles (id, displayName, title, email, avatarSeed, active, createdAt, updatedAt) VALUES (@id, @displayName, @title, @email, @avatarSeed, @active, @createdAt, @updatedAt)')
            .run(r);
        }
      });
      detail.projectRoles.forEach((pr) => {
        this.db.prepare('INSERT INTO project_roles (projectId, roleId, orderIndex) VALUES (?, ?, ?)').run(newProject.id, pr.roleId, pr.orderIndex);
      });
      detail.sections.forEach((s) => {
        const newId = randomUUID();
        sectionMap.set(s.id, newId);
        this.db.prepare('INSERT INTO sections (id, projectId, name, orderIndex, collapsed) VALUES (?, ?, ?, ?, ?)').run(newId, newProject.id, s.name, s.orderIndex, s.collapsed ? 1 : 0);
      });
      detail.workItems.forEach((w) => {
        const newId = randomUUID();
        workMap.set(w.id, newId);
        this.db
          .prepare('INSERT INTO work_items (id, projectId, sectionId, name, description, orderIndex) VALUES (?, ?, ?, ?, ?, ?)')
          .run(newId, newProject.id, sectionMap.get(w.sectionId), w.name, w.description, w.orderIndex);
      });
      detail.assignments.forEach((a) => {
        this.db
          .prepare('INSERT INTO raci_assignments (projectId, workItemId, roleId, value) VALUES (?, ?, ?, ?)')
          .run(newProject.id, workMap.get(a.workItemId), a.roleId, a.value);
      });
    });
    tx();
    return newProject;
  }

  updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'description'>>): Project {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE projects SET name = COALESCE(@name, name), description = COALESCE(@description, description), updatedAt = @updatedAt WHERE id = @id')
      .run({ ...patch, updatedAt: now, id });
    return this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Project;
  }

  deleteProject(id: string) {
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  }

  getProjectDetail(projectId: string): ProjectDetail {
    const project = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as Project;
    const roles = this.db.prepare('SELECT * FROM roles WHERE active = 1 ORDER BY displayName').all() as Role[];
    const projectRoles = this.db.prepare('SELECT * FROM project_roles WHERE projectId = ? ORDER BY orderIndex').all(projectId) as ProjectRole[];
    const sections = this.db.prepare('SELECT * FROM sections WHERE projectId = ? ORDER BY orderIndex').all(projectId) as Section[];
    const workItems = this.db
      .prepare('SELECT * FROM work_items WHERE projectId = ? ORDER BY sectionId, orderIndex')
      .all(projectId) as WorkItem[];
    const assignments = this.db.prepare('SELECT * FROM raci_assignments WHERE projectId = ?').all(projectId) as RaciAssignment[];
    return { project, roles, projectRoles, sections, workItems, assignments };
  }

  setAssignment(data: { projectId: string; workItemId: string; roleId: string; value: string | null }) {
    const { projectId, workItemId, roleId, value } = data;
    if (value === null) {
      this.db.prepare('DELETE FROM raci_assignments WHERE projectId = ? AND workItemId = ? AND roleId = ?').run(projectId, workItemId, roleId);
      return;
    }
    if (!raciValues.includes(value as any)) throw new Error('Invalid value');
    const existing = this.db
      .prepare('SELECT roleId FROM raci_assignments WHERE projectId = ? AND workItemId = ? AND value = ?')
      .get(projectId, workItemId, 'A') as { roleId: string } | undefined;
    const tx = this.db.transaction(() => {
      if (value === 'A' && existing && existing.roleId !== roleId) {
        this.db.prepare('DELETE FROM raci_assignments WHERE projectId = ? AND workItemId = ? AND roleId = ?').run(projectId, workItemId, existing.roleId);
      }
      this.db
        .prepare('INSERT INTO raci_assignments (projectId, workItemId, roleId, value) VALUES (?, ?, ?, ?) ON CONFLICT(projectId, workItemId, roleId) DO UPDATE SET value = excluded.value')
        .run(projectId, workItemId, roleId, value);
    });
    tx();
  }

  getRoles(): Role[] {
    return this.db.prepare('SELECT * FROM roles ORDER BY displayName').all() as Role[];
  }

  createRole(data: Pick<Role, 'displayName' | 'title' | 'email' | 'avatarSeed'>): Role {
    const now = new Date().toISOString();
    const role: Role = {
      id: randomUUID(),
      displayName: data.displayName,
      title: data.title ?? null,
      email: data.email ?? null,
      avatarSeed: data.avatarSeed,
      active: true,
      createdAt: now,
      updatedAt: now
    };
    this.db
      .prepare('INSERT INTO roles (id, displayName, title, email, avatarSeed, active, createdAt, updatedAt) VALUES (@id, @displayName, @title, @email, @avatarSeed, @active, @createdAt, @updatedAt)')
      .run(role);
    return role;
  }

  updateRole(id: string, patch: Partial<Pick<Role, 'displayName' | 'title' | 'email' | 'active'>>): Role {
    const now = new Date().toISOString();
    this.db
      .prepare(
        'UPDATE roles SET displayName = COALESCE(@displayName, displayName), title = COALESCE(@title, title), email = COALESCE(@email, email), active = COALESCE(@active, active), updatedAt = @updatedAt WHERE id = @id'
      )
      .run({ ...patch, updatedAt: now, id });
    return this.db.prepare('SELECT * FROM roles WHERE id = ?').get(id) as Role;
  }

  setProjectRoles(projectId: string, roleIdsInOrder: string[]) {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM project_roles WHERE projectId = ?').run(projectId);
      roleIdsInOrder.forEach((roleId, idx) => {
        this.db.prepare('INSERT INTO project_roles (projectId, roleId, orderIndex) VALUES (?, ?, ?)').run(projectId, roleId, idx);
      });
    });
    tx();
  }

  createSection(projectId: string, name: string): Section {
    const maxOrder = (this.db.prepare('SELECT COALESCE(MAX(orderIndex), -1) as max FROM sections WHERE projectId = ?').get(projectId) as { max: number }).max;
    const section: Section = { id: randomUUID(), projectId, name, orderIndex: maxOrder + 1, collapsed: false };
    this.db.prepare('INSERT INTO sections (id, projectId, name, orderIndex, collapsed) VALUES (@id, @projectId, @name, @orderIndex, @collapsed)').run(section);
    return section;
  }

  renameSection(sectionId: string, name: string): Section {
    this.db.prepare('UPDATE sections SET name = ? WHERE id = ?').run(name, sectionId);
    return this.db.prepare('SELECT * FROM sections WHERE id = ?').get(sectionId) as Section;
  }

  toggleSection(sectionId: string, collapsed: boolean) {
    this.db.prepare('UPDATE sections SET collapsed = ? WHERE id = ?').run(collapsed ? 1 : 0, sectionId);
  }

  reorderSections(projectId: string, orderedSectionIds: string[]) {
    const tx = this.db.transaction(() => {
      orderedSectionIds.forEach((id, idx) => this.db.prepare('UPDATE sections SET orderIndex = ? WHERE id = ? AND projectId = ?').run(idx, id, projectId));
    });
    tx();
  }

  createWorkItem(projectId: string, sectionId: string, name: string): WorkItem {
    const maxOrder = (this.db.prepare('SELECT COALESCE(MAX(orderIndex), -1) as max FROM work_items WHERE sectionId = ?').get(sectionId) as { max: number }).max;
    const item: WorkItem = { id: randomUUID(), projectId, sectionId, name, description: null, orderIndex: maxOrder + 1 };
    this.db
      .prepare('INSERT INTO work_items (id, projectId, sectionId, name, description, orderIndex) VALUES (@id, @projectId, @sectionId, @name, @description, @orderIndex)')
      .run(item);
    return item;
  }

  updateWorkItem(workItemId: string, patch: Partial<Pick<WorkItem, 'name' | 'description'>>): WorkItem {
    this.db
      .prepare('UPDATE work_items SET name = COALESCE(@name, name), description = COALESCE(@description, description) WHERE id = @id')
      .run({ ...patch, id: workItemId });
    return this.db.prepare('SELECT * FROM work_items WHERE id = ?').get(workItemId) as WorkItem;
  }

  deleteWorkItem(workItemId: string) {
    this.db.prepare('DELETE FROM work_items WHERE id = ?').run(workItemId);
  }

  duplicateWorkItem(workItemId: string): WorkItem {
    const current = this.db.prepare('SELECT * FROM work_items WHERE id = ?').get(workItemId) as WorkItem;
    const maxOrder = (this.db.prepare('SELECT COALESCE(MAX(orderIndex), -1) as max FROM work_items WHERE sectionId = ?').get(current.sectionId) as { max: number }).max;
    const copy: WorkItem = { ...current, id: randomUUID(), name: `${current.name} copy`, orderIndex: maxOrder + 1 };
    this.db
      .prepare('INSERT INTO work_items (id, projectId, sectionId, name, description, orderIndex) VALUES (@id, @projectId, @sectionId, @name, @description, @orderIndex)')
      .run(copy);
    const assignments = this.db
      .prepare('SELECT * FROM raci_assignments WHERE workItemId = ? AND projectId = ?')
      .all(workItemId, current.projectId) as RaciAssignment[];
    const insert = this.db.prepare('INSERT INTO raci_assignments (projectId, workItemId, roleId, value) VALUES (?, ?, ?, ?)');
    assignments.forEach((a) => insert.run(copy.projectId, copy.id, a.roleId, a.value));
    return copy;
  }

  reorderWorkItems(projectId: string, sectionId: string, orderedIds: string[]) {
    const tx = this.db.transaction(() => {
      orderedIds.forEach((id, idx) => this.db.prepare('UPDATE work_items SET orderIndex = ? WHERE id = ? AND projectId = ?').run(idx, id, projectId));
    });
    tx();
  }

  reorderWorkItemsAcrossSections(projectId: string, sections: { sectionId: string; orderedIds: string[] }[]) {
    const tx = this.db.transaction(() => {
      sections.forEach((section) => {
        section.orderedIds.forEach((id, idx) => {
          this.db.prepare('UPDATE work_items SET sectionId = ?, orderIndex = ? WHERE id = ? AND projectId = ?').run(section.sectionId, idx, id, projectId);
        });
      });
    });
    tx();
  }

  exportProject(projectId: string): ImportExportShape {
    const detail = this.getProjectDetail(projectId);
    const roleIds = detail.projectRoles.map((pr) => pr.roleId);
    const roles = detail.roles.filter((r) => roleIds.includes(r.id));
    const sectionOrder = detail.sections.sort((a, b) => a.orderIndex - b.orderIndex);
    const workItems = detail.workItems.sort((a, b) => a.orderIndex - b.orderIndex);
    const assignments = detail.assignments;
    return {
      formatVersion: 1,
      project: { name: detail.project.name, description: detail.project.description },
      roles: roles.map((r) => ({
        displayName: r.displayName,
        title: r.title ?? undefined,
        email: r.email ?? undefined,
        avatarSeed: r.avatarSeed,
        active: r.active
      })),
      sections: sectionOrder.map((s) => ({ name: s.name, orderIndex: s.orderIndex, collapsed: !!s.collapsed })),
      workItems: workItems.map((w) => ({
        sectionIndex: sectionOrder.findIndex((s) => s.id === w.sectionId),
        name: w.name,
        description: w.description ?? undefined,
        orderIndex: w.orderIndex
      })),
      assignments: assignments.map((a) => ({
        workItemIndex: workItems.findIndex((w) => w.id === a.workItemId),
        roleIndex: roles.findIndex((r) => r.id === a.roleId),
        value: a.value as any
      }))
    };
  }

  importProject(payload: unknown): Project {
    const parsed = importExportSchema.parse(payload);
    const now = new Date().toISOString();
    const project: Project = { id: randomUUID(), name: parsed.project.name, description: parsed.project.description, createdAt: now, updatedAt: now };
    const roleMap: Role[] = parsed.roles.map((r) => ({
      id: randomUUID(),
      displayName: r.displayName,
      title: r.title ?? null,
      email: r.email ?? null,
      avatarSeed: r.avatarSeed ?? r.displayName,
      active: r.active,
      createdAt: now,
      updatedAt: now
    }));
    const sectionRows: Section[] = parsed.sections.map((s, idx) => ({ id: randomUUID(), projectId: project.id, name: s.name, orderIndex: s.orderIndex ?? idx, collapsed: s.collapsed ?? false }));
    const workRows: WorkItem[] = parsed.workItems.map((w, idx) => ({
      id: randomUUID(),
      projectId: project.id,
      sectionId: sectionRows[w.sectionIndex]?.id ?? sectionRows[0].id,
      name: w.name,
      description: w.description ?? null,
      orderIndex: w.orderIndex ?? idx
    }));
    const assignments: RaciAssignment[] = parsed.assignments
      .filter((a) => a.value == null || raciValues.includes(a.value))
      .map((a) => ({
        projectId: project.id,
        workItemId: workRows[a.workItemIndex]?.id ?? workRows[0].id,
        roleId: roleMap[a.roleIndex]?.id ?? roleMap[0].id,
        value: (a.value as any) ?? null
      }));
    const tx = this.db.transaction(() => {
      this.db
        .prepare('INSERT INTO projects (id, name, description, createdAt, updatedAt) VALUES (@id, @name, @description, @createdAt, @updatedAt)')
        .run(project);
      const insertRole = this.db.prepare('INSERT INTO roles (id, displayName, title, email, avatarSeed, active, createdAt, updatedAt) VALUES (@id, @displayName, @title, @email, @avatarSeed, @active, @createdAt, @updatedAt)');
      roleMap.forEach((r) => insertRole.run(r));
      const insertPR = this.db.prepare('INSERT INTO project_roles (projectId, roleId, orderIndex) VALUES (?, ?, ?)');
      roleMap.forEach((r, idx) => insertPR.run(project.id, r.id, idx));
      const insertSection = this.db.prepare('INSERT INTO sections (id, projectId, name, orderIndex, collapsed) VALUES (?, ?, ?, ?, ?)');
      sectionRows.forEach((s) => insertSection.run(s.id, s.projectId, s.name, s.orderIndex, s.collapsed ? 1 : 0));
      const insertWork = this.db.prepare('INSERT INTO work_items (id, projectId, sectionId, name, description, orderIndex) VALUES (?, ?, ?, ?, ?, ?)');
      workRows.forEach((w) => insertWork.run(w.id, w.projectId, w.sectionId, w.name, w.description, w.orderIndex));
      const insertAssign = this.db.prepare('INSERT INTO raci_assignments (projectId, workItemId, roleId, value) VALUES (?, ?, ?, ?)');
      assignments.forEach((a) => insertAssign.run(a.projectId, a.workItemId, a.roleId, a.value));
    });
    tx();
    return project;
  }

  getValidation(projectId: string): ValidationIssue[] {
    const workItems = this.db.prepare('SELECT * FROM work_items WHERE projectId = ?').all(projectId) as WorkItem[];
    const assignments = this.db.prepare('SELECT * FROM raci_assignments WHERE projectId = ?').all(projectId) as RaciAssignment[];
    return workItems.map((w) => {
      const row = assignments.filter((a) => a.workItemId === w.id && a.value);
      const accountables = row.filter((a) => a.value === 'A');
      const responsibles = row.filter((a) => a.value === 'R');
      return {
        workItemId: w.id,
        missingAccountable: accountables.length === 0,
        missingResponsible: responsibles.length === 0,
        multipleAccountable: accountables.length > 1
      };
    });
  }

  getSummary(projectId: string): { perRole: RaciSummaryPerRole[]; perItem: RaciSummaryPerItem[] } {
    const roles = this.db.prepare('SELECT * FROM roles').all() as Role[];
    const workItems = this.db.prepare('SELECT * FROM work_items WHERE projectId = ?').all(projectId) as WorkItem[];
    const assignments = this.db.prepare('SELECT * FROM raci_assignments WHERE projectId = ?').all(projectId) as RaciAssignment[];
    const perRole: RaciSummaryPerRole[] = roles.map((r) => ({
      roleId: r.id,
      counts: { A: 0, R: 0, C: 0, I: 0, none: 0 }
    }));
    assignments.forEach((a) => {
      const target = perRole.find((p) => p.roleId === a.roleId);
      if (target && a.value) {
        const key = a.value as keyof typeof target.counts;
        target.counts[key] += 1;
      }
    });
    workItems.forEach((w) => {
      perRole.forEach((p) => {
        const has = assignments.find((a) => a.workItemId === w.id && a.roleId === p.roleId);
        if (!has) p.counts.none += 1;
      });
    });
    const perItem: RaciSummaryPerItem[] = workItems.map((w) => {
      const row = assignments.filter((a) => a.workItemId === w.id);
      const accountable = row.find((a) => a.value === 'A');
      const responsible = row.filter((a) => a.value === 'R').map((a) => a.roleId);
      return { workItemId: w.id, accountable: accountable?.roleId, responsible };
    });
    return { perRole, perItem };
  }
}
