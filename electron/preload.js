const { contextBridge, ipcRenderer } = require('electron');

// Pont sécurisé (nodeIntegration: false, contextIsolation: true, sandbox: true)
// Expose uniquement les opérations locales strictement nécessaires.
contextBridge.exposeInMainWorld('etsBamAPI', {
  isElectron: true,

  getDataDir: () => ipcRenderer.invoke('ets-bam:get-data-dir'),

  openDataDir: () => ipcRenderer.invoke('ets-bam:open-data-dir'),

  exportBackupJson: (filename, content, silent = false) =>
    ipcRenderer.invoke('ets-bam:export-backup', { filename, content, silent }),

  importBackupJson: () => ipcRenderer.invoke('ets-bam:import-backup'),

  listBackups: () => ipcRenderer.invoke('ets-bam:list-backups'),

  printA4: (silent = false) => ipcRenderer.invoke('ets-bam:print-a4', { silent }),

  savePdfPreview: (filename) => ipcRenderer.invoke('ets-bam:save-pdf', filename),
});
