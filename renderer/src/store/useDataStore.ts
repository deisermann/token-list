import { create } from 'zustand';
import { Project, ProjectDetail, Role } from '../../../shared/types';

type Tab = 'overview' | 'projects' | 'roles' | 'project';

interface State {
  tab: Tab;
  projects: Project[];
  roles: Role[];
  selectedProjectId?: string;
  projectDetail?: ProjectDetail;
  loading: boolean;
  setTab: (tab: Tab) => void;
  loadProjects: () => Promise<void>;
  loadRoles: () => Promise<void>;
  selectProject: (id: string) => Promise<void>;
  refreshProject: () => Promise<void>;
}

export const useDataStore = create<State>((set, get) => ({
  tab: 'overview',
  projects: [],
  roles: [],
  loading: false,
  setTab: (tab) => set({ tab }),
  loadProjects: async () => {
    set({ loading: true });
    const projects = await window.raci.getProjects();
    set({ projects, loading: false });
  },
  loadRoles: async () => {
    const roles = await window.raci.getRoles();
    set({ roles });
  },
  selectProject: async (id) => {
    set({ loading: true, selectedProjectId: id, tab: 'project' });
    const projectDetail = await window.raci.getProjectDetail(id);
    set({ projectDetail, loading: false });
  },
  refreshProject: async () => {
    const { selectedProjectId } = get();
    if (!selectedProjectId) return;
    const projectDetail = await window.raci.getProjectDetail(selectedProjectId);
    set({ projectDetail });
  }
}));
