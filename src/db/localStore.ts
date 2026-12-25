import {
  DEFAULT_ADMIN_PIN,
  DEFAULT_CATALOG_ITEMS,
  DEFAULT_COMPANY_SETTINGS,
  DOCUMENT_TYPE_META,
  TECH_ADMIN_EMAIL,
} from '../constants/defaults';
import {
  AdminSecurityState,
  AppBackupPayload,
  AuditEntry,
  CatalogItem,
  Client,
  CompanySettings,
  DocumentType,
  InvoiceDocument,
} from '../types';
import { createId, formatDocumentNumber } from '../utils/format';
import { getKinshasaDateParts, getKinshasaYear } from '../utils/kinshasaTime';
import { generateSalt, hashSecret } from '../utils/security';

const DB_NAME = 'ets_bam_services_local_db';
const DB_VERSION = 1;

const STORES = {
  DOCUMENTS: 'documents',
  CLIENTS: 'clients',
  CATALOG: 'catalog',
  META: 'meta',
  AUDIT: 'audit',
} as const;

const META_KEYS = {
  SETTINGS: 'company_settings',
  COUNTERS: 'document_counters',
  SECURITY: 'admin_security',
} as const;

const LS_FALLBACK_PREFIX = 'ets_bams_local_v1::';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORES.DOCUMENTS)) {
          db.createObjectStore(STORES.DOCUMENTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.CLIENTS)) {
          db.createObjectStore(STORES.CLIENTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.CATALOG)) {
          db.createObjectStore(STORES.CATALOG, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.META)) {
          db.createObjectStore(STORES.META, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORES.AUDIT)) {
          db.createObjectStore(STORES.AUDIT, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function readLocalFallback<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_PREFIX + key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function writeLocalFallback<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LS_FALLBACK_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  if (!db) return readLocalFallback<T[]>(storeName, []);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve(readLocalFallback<T[]>(storeName, []));
    } catch {
      resolve(readLocalFallback<T[]>(storeName, []));
    }
  });
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    const list = readLocalFallback<(T & { id?: string; key?: string })[]>(storeName, []);
    const itemId = (item as { id?: string; key?: string }).id ?? (item as { key?: string }).key;
    const idx = list.findIndex((x) => (x.id ?? x.key) === itemId);
    if (idx >= 0) list[idx] = item as T & { id?: string; key?: string };
    else list.push(item as T & { id?: string; key?: string });
    writeLocalFallback(storeName, list);
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    const list = readLocalFallback<{ id?: string; key?: string }[]>(storeName, []);
    writeLocalFallback(
      storeName,
      list.filter((x) => (x.id ?? x.key) !== key)
    );
    return;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    writeLocalFallback(storeName, []);
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function getMeta<T>(key: string, defaultValue: T): Promise<T> {
  const db = await openDatabase();
  if (!db) return readLocalFallback<T>(`meta::${key}`, defaultValue);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORES.META, 'readonly');
      const req = tx.objectStore(STORES.META).get(key);
      req.onsuccess = () => {
        if (req.result && 'value' in req.result) {
          resolve(req.result.value as T);
        } else {
          resolve(defaultValue);
        }
      };
      req.onerror = () => resolve(readLocalFallback<T>(`meta::${key}`, defaultValue));
    } catch {
      resolve(readLocalFallback<T>(`meta::${key}`, defaultValue));
    }
  });
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  writeLocalFallback(`meta::${key}`, value);
  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORES.META, 'readwrite');
      tx.objectStore(STORES.META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface HydratedState {
  settings: CompanySettings;
  clients: Client[];
  catalog: CatalogItem[];
  documents: InvoiceDocument[];
  counters: Record<string, number>;
  security: AdminSecurityState;
  auditLog: AuditEntry[];
}

export async function createDefaultSecurityState(): Promise<AdminSecurityState> {
  const salt = generateSalt();
  const pinHash = await hashSecret(DEFAULT_ADMIN_PIN, salt);
  return {
    adminEmail: TECH_ADMIN_EMAIL,
    pinHash,
    pinSalt: salt,
    isDefaultPin: true,
    failedAttempts: 0,
    lockedUntilIso: null,
    lastUpdatedIso: new Date().toISOString(),
  };
}

export async function loadAllLocalData(): Promise<HydratedState> {
  const [rawSettings, clients, rawCatalog, documents, counters, rawSecurity, auditLog] =
    await Promise.all([
      getMeta<CompanySettings | null>(META_KEYS.SETTINGS, null),
      getAllFromStore<Client>(STORES.CLIENTS),
      getAllFromStore<CatalogItem>(STORES.CATALOG),
      getAllFromStore<InvoiceDocument>(STORES.DOCUMENTS),
      getMeta<Record<string, number>>(META_KEYS.COUNTERS, {}),
      getMeta<AdminSecurityState | null>(META_KEYS.SECURITY, null),
      getAllFromStore<AuditEntry>(STORES.AUDIT),
    ]);

  const settings = rawSettings
    ? { ...DEFAULT_COMPANY_SETTINGS, ...rawSettings }
    : { ...DEFAULT_COMPANY_SETTINGS };
  if (!rawSettings) {
    await setMeta(META_KEYS.SETTINGS, settings);
  }

  let catalog = rawCatalog;
  if (catalog.length === 0) {
    catalog = [...DEFAULT_CATALOG_ITEMS];
    for (const item of catalog) {
      await putInStore(STORES.CATALOG, item);
    }
  }

  let security = rawSecurity;
  if (!security || !security.pinHash) {
    security = await createDefaultSecurityState();
    await setMeta(META_KEYS.SECURITY, security);
  }

  const sortedDocuments = [...documents].sort((a, b) =>
    b.createdAtIso.localeCompare(a.createdAtIso)
  );
  const sortedClients = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const sortedAudit = [...auditLog].sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));

  return {
    settings,
    clients: sortedClients,
    catalog,
    documents: sortedDocuments,
    counters,
    security,
    auditLog: sortedAudit,
  };
}

export async function saveSettings(settings: CompanySettings): Promise<void> {
  await setMeta(META_KEYS.SETTINGS, settings);
}

export async function saveCounters(counters: Record<string, number>): Promise<void> {
  await setMeta(META_KEYS.COUNTERS, counters);
}

export async function saveSecurityState(security: AdminSecurityState): Promise<void> {
  await setMeta(META_KEYS.SECURITY, security);
}

export async function saveDocument(doc: InvoiceDocument): Promise<void> {
  await putInStore(STORES.DOCUMENTS, doc);
}

export async function deleteDocumentById(id: string): Promise<void> {
  await deleteFromStore(STORES.DOCUMENTS, id);
}

export async function saveClient(client: Client): Promise<void> {
  await putInStore(STORES.CLIENTS, client);
}

export async function deleteClientById(id: string): Promise<void> {
  await deleteFromStore(STORES.CLIENTS, id);
}

export async function saveCatalogItem(item: CatalogItem): Promise<void> {
  await putInStore(STORES.CATALOG, item);
}

export async function deleteCatalogItemById(id: string): Promise<void> {
  await deleteFromStore(STORES.CATALOG, id);
}

export async function appendAuditEntry(
  action: string,
  actor: 'ADMIN_TECH' | 'OPERATIONNEL',
  details: string
): Promise<AuditEntry> {
  const now = new Date();
  const entry: AuditEntry = {
    id: createId('aud'),
    action,
    actor,
    details,
    timestampIso: now.toISOString(),
    kinshasaStamp: getKinshasaDateParts(now).fullStamp,
  };
  await putInStore(STORES.AUDIT, entry);
  return entry;
}

export function previewNextDocumentNumber(
  type: DocumentType,
  counters: Record<string, number>,
  documents: InvoiceDocument[]
): { number: string; counterKey: string; nextSeq: number } {
  const prefix = DOCUMENT_TYPE_META[type].prefix;
  const year = getKinshasaYear();
  const counterKey = `${prefix}-${year}`;

  let maxSeq = counters[counterKey] ?? 0;
  const matcher = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  for (const doc of documents) {
    const match = doc.number.match(matcher);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed > maxSeq) maxSeq = parsed;
    }
  }

  const nextSeq = maxSeq + 1;
  return {
    number: formatDocumentNumber(prefix, year, nextSeq),
    counterKey,
    nextSeq,
  };
}

export function buildBackupPayload(state: HydratedState): AppBackupPayload {
  const now = new Date();
  return {
    appName: 'ETS BAMS SERVICES.EXE',
    schemaVersion: 1,
    exportedAtIso: now.toISOString(),
    exportedAtKinshasa: getKinshasaDateParts(now).fullStamp,
    settings: state.settings,
    clients: state.clients,
    catalog: state.catalog,
    documents: state.documents,
    counters: state.counters,
    auditLog: state.auditLog.slice(0, 200),
  };
}

export function parseAndValidateBackup(rawJson: string): {
  valid: boolean;
  data?: AppBackupPayload;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<AppBackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Le fichier JSON est vide ou invalide.' };
    }
    if (!parsed.settings || !Array.isArray(parsed.documents) || !Array.isArray(parsed.clients)) {
      return {
        valid: false,
        error:
          'Format de sauvegarde non reconnu. Utilisez un fichier exporté depuis ETS BAMS SERVICES.EXE.',
      };
    }

    const normalized: AppBackupPayload = {
      appName: 'ETS BAMS SERVICES.EXE',
      schemaVersion: 1,
      exportedAtIso: parsed.exportedAtIso || new Date().toISOString(),
      exportedAtKinshasa:
        parsed.exportedAtKinshasa || getKinshasaDateParts(new Date()).fullStamp,
      settings: { ...DEFAULT_COMPANY_SETTINGS, ...parsed.settings },
      clients: parsed.clients,
      catalog: Array.isArray(parsed.catalog) && parsed.catalog.length > 0
        ? parsed.catalog
        : [...DEFAULT_CATALOG_ITEMS],
      documents: parsed.documents,
      counters: parsed.counters && typeof parsed.counters === 'object' ? parsed.counters : {},
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
    };
    return { valid: true, data: normalized };
  } catch {
    return { valid: false, error: 'Impossible de lire ce fichier : JSON mal formé.' };
  }
}

export async function restoreBackupData(
  backup: AppBackupPayload,
  mode: 'replace' | 'merge',
  currentState: HydratedState
): Promise<HydratedState> {
  if (mode === 'replace') {
    await Promise.all([
      clearStore(STORES.DOCUMENTS),
      clearStore(STORES.CLIENTS),
      clearStore(STORES.CATALOG),
    ]);
    for (const d of backup.documents) await putInStore(STORES.DOCUMENTS, d);
    for (const c of backup.clients) await putInStore(STORES.CLIENTS, c);
    for (const item of backup.catalog) await putInStore(STORES.CATALOG, item);
    await setMeta(META_KEYS.SETTINGS, backup.settings);
    await setMeta(META_KEYS.COUNTERS, backup.counters);
  } else {
    const docMap = new Map<string, InvoiceDocument>();
    for (const d of currentState.documents) docMap.set(d.id, d);
    for (const d of backup.documents) docMap.set(d.id, d);

    const clientMap = new Map<string, Client>();
    for (const c of currentState.clients) clientMap.set(c.id, c);
    for (const c of backup.clients) clientMap.set(c.id, c);

    const catMap = new Map<string, CatalogItem>();
    for (const item of currentState.catalog) catMap.set(item.id, item);
    for (const item of backup.catalog) catMap.set(item.id, item);

    const mergedCounters: Record<string, number> = { ...currentState.counters };
    for (const [k, v] of Object.entries(backup.counters)) {
      mergedCounters[k] = Math.max(mergedCounters[k] ?? 0, v);
    }

    for (const d of docMap.values()) await putInStore(STORES.DOCUMENTS, d);
    for (const c of clientMap.values()) await putInStore(STORES.CLIENTS, c);
    for (const item of catMap.values()) await putInStore(STORES.CATALOG, item);
    await setMeta(META_KEYS.COUNTERS, mergedCounters);
  }

  return loadAllLocalData();
}

export async function clearAllBusinessData(): Promise<void> {
  await Promise.all([
    clearStore(STORES.DOCUMENTS),
    clearStore(STORES.CLIENTS),
    clearStore(STORES.AUDIT),
  ]);
  await setMeta(META_KEYS.COUNTERS, {});
}
