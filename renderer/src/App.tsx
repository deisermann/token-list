import { useEffect, useMemo, useState } from 'react';
import { useDataStore } from './store/useDataStore';
import { Project, Role, Section, WorkItem, RaciAssignment, ValidationIssue } from '../../shared/types';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronRight, PlusCircle, Trash2, Copy, Save, Import, ShieldAlert } from 'lucide-react';
import clsx from 'clsx';
import './index.css';

const PillColors: Record<string, string> = {
  A: 'bg-orange-100 text-orange-700 border-orange-200',
  R: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  C: 'bg-blue-100 text-blue-700 border-blue-200',
  I: 'bg-purple-100 text-purple-700 border-purple-200'
};

function Sidebar({ projects }: { projects: Project[] }) {
  const { tab, setTab, selectProject, selectedProjectId } = useDataStore();
  return (
    <aside className="w-64 border-r bg-white h-screen sticky top-0 flex flex-col">
      <div className="p-4 text-lg font-semibold">RACI Pro</div>
      <nav className="flex-1 overflow-y-auto">
        {['overview', 'projects', 'roles'].map((item) => (
          <button
            key={item}
            onClick={() => setTab(item as any)}
            className={clsx('w-full text-left px-4 py-2 hover:bg-slate-100', tab === item && 'bg-slate-100 font-semibold')}
          >
            {item.charAt(0).toUpperCase() + item.slice(1)}
          </button>
        ))}
        <div className="mt-4 px-4 text-xs text-slate-500 uppercase">Projects</div>
        <div className="mt-2">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => selectProject(p.id)}
              className={clsx('w-full text-left px-4 py-2 hover:bg-slate-100 flex items-center gap-2', selectedProjectId === p.id && 'bg-slate-100 font-semibold')}
            >
              <span className="w-2 h-2 rounded-full bg-brand-500" />
              {p.name}
            </button>
          ))}
        </div>
      </nav>
    </aside>
  );
}

function RoleAvatar({ role }: { role: Role }) {
  const initials = role.displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return <div className="w-9 h-9 rounded-full bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center text-sm font-semibold">{initials}</div>;
}

function ProjectsList() {
  const { projects, loadProjects, selectProject } = useDataStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const create = async () => {
    if (!name.trim()) return;
    const project = await window.raci.createProject({ name, description });
    await loadProjects();
    await selectProject(project.id);
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Projects</h1>
          <p className="text-slate-500">Manage all projects and jump into a RACI matrix.</p>
        </div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="flex gap-3 mb-3">
          <input
            className="border rounded px-3 py-2 flex-1"
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="border rounded px-3 py-2 flex-1"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <button onClick={create} className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-500 flex items-center gap-2">
            <PlusCircle size={16} /> Add
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {projects.map((p) => (
            <div key={p.id} className="border rounded p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold">{p.name}</div>
                <div className="text-sm text-slate-500">{p.description}</div>
              </div>
              <button onClick={() => selectProject(p.id)} className="text-brand-600 text-sm font-semibold">Open</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RolesScreen() {
  const { roles, loadRoles } = useDataStore();
  const [form, setForm] = useState({ displayName: '', title: '', email: '' });
  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const create = async () => {
    if (!form.displayName) return;
    await window.raci.createRole({ ...form, avatarSeed: form.displayName });
    setForm({ displayName: '', title: '', email: '' });
    await loadRoles();
  };

  const toggle = async (role: Role) => {
    await window.raci.updateRole(role.id, { active: !role.active });
    await loadRoles();
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Roles</h1>
          <p className="text-slate-500">Create and manage people/roles.</p>
        </div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <input className="border rounded px-3 py-2" placeholder="Display name" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          <input className="border rounded px-3 py-2" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className="border rounded px-3 py-2" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <button onClick={create} className="px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-500">Add role</button>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {roles.map((r) => (
          <div key={r.id} className="bg-white border rounded p-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <RoleAvatar role={r} />
              <div>
                <div className="font-semibold">{r.displayName}</div>
                <div className="text-sm text-slate-500">{r.title}</div>
              </div>
            </div>
            <button onClick={() => toggle(r)} className={clsx('text-sm font-semibold', r.active ? 'text-emerald-600' : 'text-slate-500')}>
              {r.active ? 'Active' : 'Inactive'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SortableSection({ section, children }: { section: Section; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: section.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="border rounded-lg bg-white shadow-sm">
      {children}
    </div>
  );
}

function WorkItemRow({ item, roles, assignments, onChange, onDuplicate, onDelete }: { item: WorkItem; roles: Role[]; assignments: RaciAssignment[]; onChange: (roleId: string, value: string | null) => void; onDuplicate: () => void; onDelete: () => void }) {
  const [focusedRole, setFocusedRole] = useState<string | null>(null);

  const onKey = (event: React.KeyboardEvent<HTMLDivElement>, roleId: string) => {
    const cycle = ['', 'R', 'A', 'C', 'I'];
    if (['a', 'r', 'c', 'i'].includes(event.key.toLowerCase())) {
      const val = event.key.toUpperCase();
      onChange(roleId, val);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      onChange(roleId, null);
    } else if (event.key === 'Enter' || event.key === ' ') {
      const current = assignments.find((a) => a.roleId === roleId)?.value ?? '';
      const idx = cycle.indexOf(current);
      const next = cycle[(idx + 1) % cycle.length];
      onChange(roleId, next || null);
    }
  };

  return (
    <div className="grid" style={{ gridTemplateColumns: `280px repeat(${roles.length}, minmax(100px, 1fr))` }}>
      <div className="sticky left-0 bg-white border-b flex items-center justify-between px-3 py-2">
        <div>
          <div className="font-medium">{item.name}</div>
        </div>
        <div className="flex gap-2 text-slate-500">
          <button onClick={onDuplicate} title="Duplicate"><Copy size={14} /></button>
          <button onClick={onDelete} title="Delete"><Trash2 size={14} /></button>
        </div>
      </div>
      {roles.map((role) => {
        const assignment = assignments.find((a) => a.roleId === role.id)?.value ?? null;
        return (
          <div
            key={role.id}
            tabIndex={0}
            onFocus={() => setFocusedRole(role.id)}
            onKeyDown={(e) => onKey(e, role.id)}
            onClick={() => {
              const cycle = [null, 'R', 'A', 'C', 'I'] as (string | null)[];
              const idx = cycle.indexOf(assignment);
              const next = cycle[(idx + 1) % cycle.length];
              onChange(role.id, next);
            }}
            className={clsx(
              'border-b border-l flex items-center justify-center py-2 cursor-pointer focus:outline-none',
              focusedRole === role.id && 'ring-2 ring-brand-200'
            )}
          >
            {assignment ? <span className={clsx('px-3 py-1 rounded-full border text-sm font-semibold', PillColors[assignment])}>{assignment}</span> : <span className="text-slate-400 text-sm">—</span>}
          </div>
        );
      })}
    </div>
  );
}

function ProjectView({ detail }: { detail: ReturnType<typeof useDataStore.getState>['projectDetail'] }) {
  const { refreshProject, selectedProjectId } = useDataStore();
  const [validation, setValidation] = useState<ValidationIssue[]>([]);
  const [showValidation, setShowValidation] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor));

  const rolesInProject = useMemo(() => {
    if (!detail) return [] as Role[];
    return detail.projectRoles
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((pr) => detail.roles.find((r) => r.id === pr.roleId)!)
      .filter(Boolean);
  }, [detail]);

  const sections = useMemo(() => (detail ? [...detail.sections].sort((a, b) => a.orderIndex - b.orderIndex) : []), [detail]);

  const assignmentsByWork: Record<string, RaciAssignment[]> = useMemo(() => {
    const map: Record<string, RaciAssignment[]> = {};
    detail?.assignments.forEach((a) => {
      map[a.workItemId] = map[a.workItemId] || [];
      map[a.workItemId].push(a);
    });
    return map;
  }, [detail]);

  const validate = async () => {
    if (!selectedProjectId) return;
    const issues = await window.raci.getValidation(selectedProjectId);
    setValidation(issues);
    setShowValidation(true);
  };

  const exportJson = async () => selectedProjectId && window.raci.exportProjectToJson(selectedProjectId);
  const exportCsv = async () => selectedProjectId && window.raci.exportProjectToCsv(selectedProjectId);

  const toggleAssignment = async (workItemId: string, roleId: string, value: string | null) => {
    await window.raci.setAssignment({ projectId: detail!.project.id, workItemId, roleId, value: value as any });
    await refreshProject();
  };

  const reorderSections = async (orderedIds: string[]) => {
    await window.raci.reorderSections(detail!.project.id, orderedIds);
    await refreshProject();
  };

  const addSection = async () => {
    await window.raci.createSection(detail!.project.id, `Section ${sections.length + 1}`);
    await refreshProject();
  };

  const addWorkItem = async (sectionId: string) => {
    await window.raci.createWorkItem(detail!.project.id, sectionId, 'New work item');
    await refreshProject();
  };

  const duplicateItem = async (id: string) => {
    await window.raci.duplicateWorkItem(id);
    await refreshProject();
  };

  const deleteItem = async (id: string) => {
    if (confirm('Delete work item?')) {
      await window.raci.deleteWorkItem(id);
      await refreshProject();
    }
  };

  const handleDragEnd = async (event: any) => {
    const { active, over } = event;
    if (!active || !over || active.id === over.id) return;
    const ordered = arrayMove(
      sections.map((s) => s.id),
      sections.findIndex((s) => s.id === active.id),
      sections.findIndex((s) => s.id === over.id)
    );
    await reorderSections(ordered);
  };

  if (!detail) return null;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{detail.project.name}</h1>
          <p className="text-slate-500">{detail.project.description}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={validate} className="px-3 py-2 border rounded flex items-center gap-2"><ShieldAlert size={16} /> Validate</button>
          <button onClick={exportJson} className="px-3 py-2 border rounded flex items-center gap-2"><Save size={16} /> Export JSON</button>
          <button onClick={exportCsv} className="px-3 py-2 border rounded flex items-center gap-2"><Save size={16} /> Export CSV</button>
          <button onClick={() => window.raci.importProjectFromJson().then(refreshProject)} className="px-3 py-2 border rounded flex items-center gap-2">
            <Import size={16} /> Import
          </button>
        </div>
      </div>
      <div className="flex gap-3 items-center">
        <div className="font-semibold">Roles</div>
        <div className="flex gap-2">
          {rolesInProject.map((r) => (
            <div key={r.id} className="flex items-center gap-2 bg-white border rounded-full px-3 py-1 shadow-sm">
              <RoleAvatar role={r} />
              <div className="text-sm">
                <div className="font-semibold">{r.displayName}</div>
                {r.title && <div className="text-slate-500">{r.title}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">RACI Matrix</h2>
        <button onClick={addSection} className="px-3 py-2 bg-brand-600 text-white rounded flex items-center gap-2">
          <PlusCircle size={16} /> Add section
        </button>
      </div>

      <div className="border rounded-lg bg-white overflow-hidden shadow-sm">
        <div className="grid" style={{ gridTemplateColumns: `280px repeat(${rolesInProject.length}, minmax(100px, 1fr))` }}>
          <div className="bg-slate-50 px-3 py-2 font-semibold sticky left-0 z-10">Work Item</div>
          {rolesInProject.map((r) => (
            <div key={r.id} className="bg-slate-50 px-3 py-2 font-semibold text-center border-l">
              {r.displayName}
            </div>
          ))}
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} modifiers={[restrictToVerticalAxis]}>
          <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3 p-3">
              {sections.map((section) => {
                const items = detail.workItems.filter((w) => w.sectionId === section.id).sort((a, b) => a.orderIndex - b.orderIndex);
                return (
                  <SortableSection key={section.id} section={section}>
                    <div className="flex items-center justify-between px-3 py-2 border-b bg-slate-50">
                      <div className="flex items-center gap-2">
                        {section.collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                        <input
                          className="bg-transparent font-semibold focus:outline-none"
                          defaultValue={section.name}
                          onBlur={async (e) => {
                            if (e.target.value !== section.name) {
                              await window.raci.renameSection(section.id, e.target.value);
                              await refreshProject();
                            }
                          }}
                        />
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <button onClick={() => window.raci.toggleSection(section.id, !section.collapsed).then(refreshProject)} className="text-slate-500">{section.collapsed ? 'Expand' : 'Collapse'}</button>
                        <button onClick={() => addWorkItem(section.id)} className="text-brand-600 font-semibold">Add item</button>
                      </div>
                    </div>
                    {!section.collapsed && (
                      <div className="divide-y">
                        {items.map((item) => (
                          <WorkItemRow
                            key={item.id}
                            item={item}
                            roles={rolesInProject}
                            assignments={assignmentsByWork[item.id] || []}
                            onChange={(roleId, value) => toggleAssignment(item.id, roleId, value)}
                            onDuplicate={() => duplicateItem(item.id)}
                            onDelete={() => deleteItem(item.id)}
                          />
                        ))}
                      </div>
                    )}
                  </SortableSection>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {showValidation && (
        <div className="border rounded-lg bg-white shadow-sm p-4">
          <div className="flex items-center gap-2 text-amber-700 mb-2">
            <ShieldAlert size={16} /> Validation results
          </div>
          <div className="space-y-2">
            {validation.map((v) => {
              const work = detail.workItems.find((w) => w.id === v.workItemId);
              return (
                <div key={v.workItemId} className="flex items-center justify-between bg-amber-50 border border-amber-200 px-3 py-2 rounded">
                  <div>
                    <div className="font-semibold">{work?.name}</div>
                    <div className="text-sm text-amber-700">
                      {v.missingAccountable && 'Missing A. '} {v.multipleAccountable && 'Multiple A. '} {v.missingResponsible && 'Missing R.'}
                    </div>
                  </div>
                  <button onClick={() => setShowValidation(false)} className="text-sm text-amber-700">Dismiss</button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { projects, loadProjects, tab, projectDetail } = useDataStore();
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar projects={projects} />
      <main className="flex-1 overflow-y-auto">
        {tab === 'overview' && (
          <div className="p-6 space-y-4">
            <h1 className="text-2xl font-semibold">Welcome to RACI Pro</h1>
            <p className="text-slate-600 max-w-3xl">
              Build responsibility matrices offline. Create projects, invite roles, add sections and work items, then mark each cell with A/R/C/I. Keyboard shortcuts: click a cell and use A, R, C, I or Backspace to clear.
            </p>
          </div>
        )}
        {tab === 'projects' && <ProjectsList />}
        {tab === 'roles' && <RolesScreen />}
        {tab === 'project' && <ProjectView detail={projectDetail} />}
      </main>
    </div>
  );
}
