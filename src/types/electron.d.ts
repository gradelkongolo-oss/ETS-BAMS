export interface ElectronBackupFile {
  name: string;
  sizeBytes: number;
  modifiedAtIso: string;
}

export interface EtsBamDesktopAPI {
  isElectron: boolean;
  getDataDir: () => Promise<string>;
  openDataDir: () => Promise<{ success: boolean; path: string; error: string | null }>;
  exportBackupJson: (
    filename: string,
    content: string,
    silent?: boolean
  ) => Promise<{
    success: boolean;
    canceled: boolean;
    filePath?: string;
    backupPath?: string;
    error?: string;
  }>;
  importBackupJson: () => Promise<{
    success: boolean;
    canceled: boolean;
    filePath?: string;
    filename?: string;
    content?: string;
    error?: string;
  }>;
  listBackups: () => Promise<{
    success: boolean;
    dir: string;
    files: ElectronBackupFile[];
    error?: string;
  }>;
  printA4: (silent?: boolean) => Promise<{ success: boolean; reason: string | null }>;
  savePdfPreview: (
    filename: string
  ) => Promise<{ success: boolean; canceled: boolean; filePath?: string; error?: string }>;
}

declare global {
  interface Window {
    etsBamAPI?: EtsBamDesktopAPI;
  }
}
