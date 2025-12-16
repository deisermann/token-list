import { contextBridge, ipcRenderer } from 'electron';
import { RendererApi } from '../shared/types';

const api: RendererApi = {
  getProjects: () => ipcRenderer.invoke('projects:list'),
  createProject: (data) => ipcRenderer.invoke('projects:create', data),
  duplicateProject: (id) => ipcRenderer.invoke('projects:duplicate', id),
  updateProject: (id, patch) => ipcRenderer.invoke('projects:update', id, patch),
  deleteProject: (id) => ipcRenderer.invoke('projects:delete', id),
  getProjectDetail: (id) => ipcRenderer.invoke('projects:detail', id),
  setAssignment: (data) => ipcRenderer.invoke('assignments:set', data),
  getRoles: () => ipcRenderer.invoke('roles:list'),
  createRole: (data) => ipcRenderer.invoke('roles:create', data),
  updateRole: (id, patch) => ipcRenderer.invoke('roles:update', id, patch),
  setProjectRoles: (projectId, roleIds) => ipcRenderer.invoke('roles:setProjectRoles', projectId, roleIds),
  assignRolesToProject: (projectId, roleIds) => ipcRenderer.invoke('roles:setProjectRoles', projectId, roleIds),
  createSection: (projectId, name) => ipcRenderer.invoke('sections:create', projectId, name),
  renameSection: (sectionId, name) => ipcRenderer.invoke('sections:rename', sectionId, name),
  toggleSection: (sectionId, collapsed) => ipcRenderer.invoke('sections:toggle', sectionId, collapsed),
  reorderSections: (projectId, ids) => ipcRenderer.invoke('sections:reorder', projectId, ids),
  createWorkItem: (projectId, sectionId, name) => ipcRenderer.invoke('work:create', projectId, sectionId, name),
  updateWorkItem: (workId, patch) => ipcRenderer.invoke('work:update', workId, patch),
  deleteWorkItem: (workId) => ipcRenderer.invoke('work:delete', workId),
  duplicateWorkItem: (workId) => ipcRenderer.invoke('work:duplicate', workId),
  reorderWorkItems: (projectId, sectionId, ids) => ipcRenderer.invoke('work:reorder', projectId, sectionId, ids),
  reorderWorkItemsAcrossSections: (projectId, sections) => ipcRenderer.invoke('work:reorderSections', projectId, sections),
  exportProjectToJson: (projectId) => ipcRenderer.invoke('export:json', projectId),
  importProjectFromJson: () => ipcRenderer.invoke('import:json'),
  exportProjectToCsv: (projectId) => ipcRenderer.invoke('export:csv', projectId),
  getValidation: (projectId) => ipcRenderer.invoke('validate', projectId),
  getSummary: (projectId) => ipcRenderer.invoke('summary', projectId)
};

contextBridge.exposeInMainWorld('raci', api);
