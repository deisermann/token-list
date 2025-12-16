import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import fs from 'fs';
import { RaciDatabase } from './database';
import { ImportExportShape } from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let db: RaciDatabase;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    const prodIndex = path.join(process.resourcesPath, 'app/renderer/index.html');
    mainWindow.loadFile(prodIndex);
  }
};

const setupIpc = () => {
  ipcMain.handle('projects:list', () => db.getProjects());
  ipcMain.handle('projects:create', (_, data) => db.createProject(data));
  ipcMain.handle('projects:duplicate', (_, id) => db.duplicateProject(id));
  ipcMain.handle('projects:update', (_, id, patch) => db.updateProject(id, patch));
  ipcMain.handle('projects:delete', (_, id) => db.deleteProject(id));
  ipcMain.handle('projects:detail', (_, id) => db.getProjectDetail(id));

  ipcMain.handle('roles:list', () => db.getRoles());
  ipcMain.handle('roles:create', (_, data) => db.createRole(data));
  ipcMain.handle('roles:update', (_, id, patch) => db.updateRole(id, patch));
  ipcMain.handle('roles:setProjectRoles', (_, projectId, roleIds) => db.setProjectRoles(projectId, roleIds));

  ipcMain.handle('sections:create', (_, projectId, name) => db.createSection(projectId, name));
  ipcMain.handle('sections:rename', (_, sectionId, name) => db.renameSection(sectionId, name));
  ipcMain.handle('sections:toggle', (_, sectionId, collapsed) => db.toggleSection(sectionId, collapsed));
  ipcMain.handle('sections:reorder', (_, projectId, ids) => db.reorderSections(projectId, ids));

  ipcMain.handle('work:create', (_, projectId, sectionId, name) => db.createWorkItem(projectId, sectionId, name));
  ipcMain.handle('work:update', (_, workId, patch) => db.updateWorkItem(workId, patch));
  ipcMain.handle('work:delete', (_, workId) => db.deleteWorkItem(workId));
  ipcMain.handle('work:duplicate', (_, workId) => db.duplicateWorkItem(workId));
  ipcMain.handle('work:reorder', (_, projectId, sectionId, ids) => db.reorderWorkItems(projectId, sectionId, ids));
  ipcMain.handle('work:reorderSections', (_, projectId, sections) => db.reorderWorkItemsAcrossSections(projectId, sections));

  ipcMain.handle('assignments:set', (_, payload) => db.setAssignment(payload));
  ipcMain.handle('validate', (_, projectId) => db.getValidation(projectId));
  ipcMain.handle('summary', (_, projectId) => db.getSummary(projectId));

  ipcMain.handle('export:json', async (_, projectId) => {
    const detail = db.exportProject(projectId);
    const result = await dialog.showSaveDialog({
      filters: [{ name: 'JSON', extensions: ['json'] }],
      defaultPath: `project-${projectId}.json`
    });
    if (result.canceled || !result.filePath) return;
    fs.writeFileSync(result.filePath, JSON.stringify(detail, null, 2), 'utf-8');
  });

  ipcMain.handle('import:json', async () => {
    const open = await dialog.showOpenDialog({ filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
    if (open.canceled || !open.filePaths[0]) throw new Error('No file selected');
    const content = fs.readFileSync(open.filePaths[0], 'utf-8');
    const parsed = JSON.parse(content) as ImportExportShape;
    const project = db.importProject(parsed);
    return project;
  });

  ipcMain.handle('export:csv', async (_, projectId) => {
    const detail = db.getProjectDetail(projectId);
    const roles = detail.projectRoles
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((pr) => detail.roles.find((r) => r.id === pr.roleId)!)
      .filter(Boolean);
    const sections = detail.sections.sort((a, b) => a.orderIndex - b.orderIndex);
    const workItems = detail.workItems.sort((a, b) => a.orderIndex - b.orderIndex);
    const rows: string[] = [];
    const header = ['Section', 'Work Item', ...roles.map((r) => r.displayName)];
    rows.push(header.join(','));
    workItems.forEach((w) => {
      const section = sections.find((s) => s.id === w.sectionId);
      const row: string[] = [section?.name ?? '', w.name];
      roles.forEach((role) => {
        const cell = detail.assignments.find((a) => a.workItemId === w.id && a.roleId === role.id);
        row.push(cell?.value ?? '');
      });
      rows.push(row.map((value) => `"${value.replace(/"/g, '""')}"`).join(','));
    });
    const result = await dialog.showSaveDialog({
      filters: [{ name: 'CSV', extensions: ['csv'] }],
      defaultPath: `project-${projectId}.csv`
    });
    if (result.canceled || !result.filePath) return;
    fs.writeFileSync(result.filePath, rows.join('\n'), 'utf-8');
  });
};

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.whenReady().then(() => {
  db = new RaciDatabase();
  setupIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
