const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const fs = require('fs');
const path = require('path');

// Verrou d'instance unique pour protéger la base locale IndexedDB et ETS-BAM-Data
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

/** @type {BrowserWindow | null} */
let mainWindow = null;

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'ETS-BAM-Data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getBackupsDir() {
  const dir = path.join(getDataDir(), 'sauvegardes');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function sanitizeFilename(rawName, fallback) {
  const base = path.basename(String(rawName || fallback));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned || fallback;
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function createMainWindow() {
  // Crée le dossier local ETS-BAM-Data dès le démarrage
  getDataDir();
  getBackupsDir();

  // Supprime complètement la barre de menu Windows (Fichier, Édition, Affichage...)
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    title: 'ETS BAMS SERVICES.EXE',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    width: 1400,
    height: 880,
    minWidth: 1280,
    minHeight: 800,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#F8FAFC',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Désactive définitivement la barre de menu même via la touche Alt
  mainWindow.setMenuBarVisibility(false);

  // Charge le build local dist/index.html en production
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    mainWindow.loadFile(indexPath);
  }

  // Ouvre la fenêtre maximisée sans flash blanc
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.maximize();
    mainWindow.show();
  });

  // Ouvre les liens externes (ex. WhatsApp wa.me) dans le navigateur système / WhatsApp Desktop
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Bloque toute navigation interne hors du build local
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalFile = url.startsWith('file://');
    const isDevServer =
      isDev &&
      process.env.VITE_DEV_SERVER_URL &&
      url.startsWith(process.env.VITE_DEV_SERVER_URL);

    if (!isLocalFile && !isDevServer) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    }
  });

  // Raccourci clavier Ctrl+P pour impression A4 locale
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && !input.shift && !input.alt && input.key.toLowerCase() === 'p') {
      event.preventDefault();
      mainWindow?.webContents.print({
        silent: false,
        printBackground: true,
        color: true,
        pageSize: 'A4',
        margins: { marginType: 'none' },
      });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --- IPC locaux sécurisés (dossier ETS-BAM-Data, sauvegardes JSON, impression A4 / PDF) ---

ipcMain.handle('ets-bam:get-data-dir', () => {
  return getDataDir();
});

ipcMain.handle('ets-bam:open-data-dir', async () => {
  const dir = getDataDir();
  const errorMsg = await shell.openPath(dir);
  return { success: !errorMsg, path: dir, error: errorMsg || null };
});

ipcMain.handle('ets-bam:export-backup', async (_event, payload) => {
  if (!payload || typeof payload.content !== 'string') {
    return { success: false, canceled: false, error: 'Contenu de sauvegarde invalide.' };
  }

  const backupsDir = getBackupsDir();
  const safeName = sanitizeFilename(payload.filename, 'SAUVEGARDE_ETS_BAM_SERVICES.json');
  const defaultPath = path.join(backupsDir, safeName);

  // Copie de sécurité automatique dans ETS-BAM-Data/sauvegardes
  try {
    fs.writeFileSync(defaultPath, payload.content, 'utf8');
  } catch {
    // Non bloquant si l'utilisateur choisit ensuite une clé USB
  }

  if (payload.silent) {
    return { success: true, canceled: false, filePath: defaultPath };
  }

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exporter une sauvegarde JSON — ETS BAM SERVICES',
    defaultPath,
    buttonLabel: 'Enregistrer la sauvegarde',
    filters: [{ name: 'Sauvegarde JSON', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePath) {
    return { success: false, canceled: true, backupPath: defaultPath };
  }

  try {
    fs.writeFileSync(result.filePath, payload.content, 'utf8');
    return { success: true, canceled: false, filePath: result.filePath, backupPath: defaultPath };
  } catch (err) {
    return {
      success: false,
      canceled: false,
      error: err instanceof Error ? err.message : 'Erreur d’écriture du fichier.',
    };
  }
});

ipcMain.handle('ets-bam:import-backup', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importer une sauvegarde JSON — ETS BAM SERVICES',
    defaultPath: getBackupsDir(),
    buttonLabel: 'Importer',
    properties: ['openFile'],
    filters: [{ name: 'Sauvegarde JSON', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { success: false, canceled: true };
  }

  const chosenPath = result.filePaths[0];
  try {
    const content = fs.readFileSync(chosenPath, 'utf8');
    return {
      success: true,
      canceled: false,
      filePath: chosenPath,
      filename: path.basename(chosenPath),
      content,
    };
  } catch (err) {
    return {
      success: false,
      canceled: false,
      error: err instanceof Error ? err.message : 'Impossible de lire le fichier.',
    };
  }
});

ipcMain.handle('ets-bam:list-backups', () => {
  const backupsDir = getBackupsDir();
  try {
    const files = fs
      .readdirSync(backupsDir)
      .filter((name) => name.toLowerCase().endsWith('.json'))
      .map((name) => {
        const fullPath = path.join(backupsDir, name);
        const stat = fs.statSync(fullPath);
        return {
          name,
          sizeBytes: stat.size,
          modifiedAtIso: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.modifiedAtIso.localeCompare(a.modifiedAtIso));
    return { success: true, dir: backupsDir, files };
  } catch (err) {
    return {
      success: false,
      dir: backupsDir,
      files: [],
      error: err instanceof Error ? err.message : 'Erreur de lecture du dossier.',
    };
  }
});

ipcMain.handle('ets-bam:print-a4', async (_event, options = {}) => {
  if (!mainWindow) return { success: false, reason: 'Fenêtre indisponible' };
  const silent = Boolean(options && options.silent);
  return new Promise((resolve) => {
    mainWindow.webContents.print(
      {
        silent,
        printBackground: true,
        color: true,
        pageSize: 'A4',
        margins: { marginType: 'none' },
      },
      (success, failureReason) => {
        resolve({ success, reason: failureReason || null });
      }
    );
  });
});

ipcMain.handle('ets-bam:save-pdf', async (_event, rawFilename) => {
  if (!mainWindow) return { success: false, canceled: false, error: 'Fenêtre indisponible' };

  const safeName = sanitizeFilename(rawFilename, 'DOCUMENT_ETS_BAM_SERVICES.pdf');
  const defaultPath = path.join(getDataDir(), safeName);

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Enregistrer en PDF A4 — ETS BAM SERVICES',
    defaultPath,
    buttonLabel: 'Enregistrer le PDF',
    filters: [{ name: 'Document PDF', extensions: ['pdf'] }],
  });

  if (result.canceled || !result.filePath) {
    return { success: false, canceled: true };
  }

  try {
    const pdfBuffer = await mainWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
    fs.writeFileSync(result.filePath, pdfBuffer);
    return { success: true, canceled: false, filePath: result.filePath };
  } catch (err) {
    return {
      success: false,
      canceled: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la création du PDF.',
    };
  }
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  app.setName('ETS BAM SERVICES');
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
