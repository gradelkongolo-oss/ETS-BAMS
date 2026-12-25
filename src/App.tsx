import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FilePlus2,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminAuthModal } from './components/AdminAuthModal';
import { BrandLogo } from './components/BrandLogo';
import { ClientsView } from './components/ClientsView';
import { DashboardView } from './components/DashboardView';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import { EkMonogram } from './components/EkMonogram';
import { HistoryView } from './components/HistoryView';
import { InstallAppButton } from './components/InstallAppButton';
import { InvoiceEditorView } from './components/InvoiceEditorView';
import { SettingsView } from './components/SettingsView';
import {
  DEFAULT_COMPANY_SETTINGS,
  DOCUMENT_TYPE_META,
  INACTIVITY_TIMEOUT_MS,
} from './constants/defaults';
import {
  appendAuditEntry,
  buildBackupPayload,
  clearAllBusinessData,
  deleteCatalogItemById,
  deleteClientById,
  deleteDocumentById,
  loadAllLocalData,
  previewNextDocumentNumber,
  restoreBackupData,
  saveCatalogItem,
  saveClient,
  saveCounters,
  saveDocument,
  saveSecurityState,
  saveSettings,
} from './db/localStore';
import {
  AdminRole,
  AdminSecurityState,
  AppBackupPayload,
  AuditEntry,
  CatalogItem,
  Client,
  CompanySettings,
  DocumentStatus,
  DocumentType,
  InvoiceDocument,
  NavView,
} from './types';
import { buildDemoSeedData } from './utils/demoData';
import { createId, downloadTextFile, formatRate } from './utils/format';
import { getKinshasaDateParts } from './utils/kinshasaTime';

const NAV_ITEMS: { id: NavView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'editor', label: 'Nouveau document', icon: FilePlus2 },
  { id: 'history', label: 'Historique', icon: History },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'settings', label: 'Paramètres & Sauvegarde', icon: Settings },
];

export default function App() {
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Core local state
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [clients, setClients] = useState<Client[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [documents, setDocuments] = useState<InvoiceDocument[]>([]);
  const [counters, setCounters] = useState<Record<string, number>>({});
  const [security, setSecurity] = useState<AdminSecurityState | null>(null);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);

  // Editor & preview state
  const [editorInitialType, setEditorInitialType] = useState<DocumentType>('FACTURE');
  const [editingDoc, setEditingDoc] = useState<InvoiceDocument | null>(null);
  const [prefillClient, setPrefillClient] = useState<Client | null>(null);
  const [convertedFrom, setConvertedFrom] = useState<{
    source: InvoiceDocument;
    targetType: DocumentType;
  } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<InvoiceDocument | null>(null);

  // Admin governance state
  const [adminRole, setAdminRole] = useState<AdminRole>('NONE');
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminRemainingSec, setAdminRemainingSec] = useState<number>(
    INACTIVITY_TIMEOUT_MS / 1000
  );
  const lastActivityRef = useRef<number>(Date.now());

  // Live Kinshasa clock (UTC+1)
  const [clock, setClock] = useState(() => getKinshasaDateParts());

  // Subtle toast notifications
  const [toast, setToast] = useState<{ message: string; kind: 'ok' | 'info' | 'err' } | null>(null);
  const showToast = useCallback((message: string, kind: 'ok' | 'info' | 'err' = 'ok') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Live Kinshasa clock tick
  useEffect(() => {
    const interval = window.setInterval(() => {
      setClock(getKinshasaDateParts());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Hydrate all local data from IndexedDB on boot
  useEffect(() => {
    let active = true;
    loadAllLocalData()
      .then((hydrated) => {
        if (!active) return;
        setSettings(hydrated.settings);
        setClients(hydrated.clients);
        setCatalog(hydrated.catalog);
        setDocuments(hydrated.documents);
        setCounters(hydrated.counters);
        setSecurity(hydrated.security);
        setAuditLog(hydrated.auditLog);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-disconnect technical admin after 5 minutes of inactivity
  const lockAdmin = useCallback(
    (reason?: string) => {
      setAdminRole('NONE');
      if (reason) showToast(reason, 'info');
    },
    [showToast]
  );

  useEffect(() => {
    if (adminRole !== 'TECH_ADMIN') return;
    lastActivityRef.current = Date.now();
    setAdminRemainingSec(INACTIVITY_TIMEOUT_MS / 1000);

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const leftMs = Math.max(0, INACTIVITY_TIMEOUT_MS - elapsed);
      setAdminRemainingSec(Math.ceil(leftMs / 1000));
      if (leftMs <= 0) {
        lockAdmin('Session administrateur verrouillée après 5 minutes d’inactivité.');
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(timer);
    };
  }, [adminRole, lockAdmin]);

  const logAction = useCallback(
    async (action: string, details: string, forceActor?: 'ADMIN_TECH' | 'OPERATIONNEL') => {
      const actor = forceActor ?? (adminRole === 'TECH_ADMIN' ? 'ADMIN_TECH' : 'OPERATIONNEL');
      const entry = await appendAuditEntry(action, actor, details);
      setAuditLog((prev) => [entry, ...prev]);
    },
    [adminRole]
  );

  // Navigation helpers
  const startNewDocument = (type: DocumentType = 'FACTURE') => {
    setEditingDoc(null);
    setPrefillClient(null);
    setConvertedFrom(null);
    setEditorInitialType(type);
    setView('editor');
    setMobileMenuOpen(false);
  };

  const handleEditDocument = (doc: InvoiceDocument) => {
    setPreviewDoc(null);
    setConvertedFrom(null);
    setPrefillClient(null);
    setEditingDoc(doc);
    setEditorInitialType(doc.type);
    setView('editor');
  };

  const handleConvertDocument = (source: InvoiceDocument, targetType: DocumentType) => {
    setPreviewDoc(null);
    setEditingDoc(null);
    setPrefillClient(null);
    setConvertedFrom({ source, targetType });
    setEditorInitialType(targetType);
    setView('editor');
  };

  const handleDuplicateDocument = async (source: InvoiceDocument) => {
    const numInfo = previewNextDocumentNumber(source.type, counters, documents);
    const now = new Date();
    const kin = getKinshasaDateParts(now);

    const duplicated: InvoiceDocument = {
      ...source,
      id: createId('doc'),
      number: numInfo.number,
      status: DOCUMENT_TYPE_META[source.type].defaultStatus,
      lines: source.lines.map((l) => ({ ...l, id: createId('line') })),
      referenceDocNumber: undefined,
      createdAtIso: now.toISOString(),
      kinshasaDateDisplay: kin.dateDisplay,
      kinshasaTimeDisplay: kin.timeDisplay,
      updatedAtIso: now.toISOString(),
      isDemo: false,
    };

    const nextCounters = { ...counters, [numInfo.counterKey]: numInfo.nextSeq };
    await Promise.all([saveDocument(duplicated), saveCounters(nextCounters)]);
    setDocuments((prev) => [duplicated, ...prev]);
    setCounters(nextCounters);
    await logAction('Duplication', `${source.number} → ${duplicated.number}`);
    showToast(`Document dupliqué sous le numéro ${duplicated.number}.`);
    setPreviewDoc(duplicated);
  };

  const handleSaveDocument = async (
    savedDoc: InvoiceDocument,
    meta: {
      counterKey?: string;
      nextSeq?: number;
      saveNewClient?: Client;
      updatedRate?: number;
      openPreview: boolean;
    }
  ) => {
    await saveDocument(savedDoc);

    let nextCounters = counters;
    if (meta.counterKey && typeof meta.nextSeq === 'number') {
      nextCounters = {
        ...counters,
        [meta.counterKey]: Math.max(counters[meta.counterKey] ?? 0, meta.nextSeq),
      };
      await saveCounters(nextCounters);
      setCounters(nextCounters);
    }

    if (meta.saveNewClient) {
      await saveClient(meta.saveNewClient);
      setClients((prev) =>
        [...prev, meta.saveNewClient!].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      );
    }

    if (meta.updatedRate && meta.updatedRate !== settings.tauxDuJour) {
      const nextSettings = { ...settings, tauxDuJour: meta.updatedRate };
      await saveSettings(nextSettings);
      setSettings(nextSettings);
    }

    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === savedDoc.id);
      const next = exists
        ? prev.map((d) => (d.id === savedDoc.id ? savedDoc : d))
        : [savedDoc, ...prev];
      return next.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    });

    await logAction(
      editingDoc ? 'Modification document' : 'Création document',
      `${savedDoc.number} — ${savedDoc.client.name}`
    );

    setEditingDoc(null);
    setConvertedFrom(null);
    setPrefillClient(null);
    setView('history');
    showToast(`${DOCUMENT_TYPE_META[savedDoc.type].shortLabel} ${savedDoc.number} enregistré.`);
    if (meta.openPreview) {
      setPreviewDoc(savedDoc);
    }
  };

  const handleStatusChange = async (docId: string, status: DocumentStatus) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;
    const updated: InvoiceDocument = {
      ...target,
      status,
      updatedAtIso: new Date().toISOString(),
    };
    await saveDocument(updated);
    setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
    if (previewDoc && previewDoc.id === docId) setPreviewDoc(updated);
    await logAction('Changement statut', `${target.number} → ${status}`);
    showToast(`Statut de ${target.number} mis à jour.`);
  };

  const handleDeleteDocument = async (docId: string) => {
    const target = documents.find((d) => d.id === docId);
    await deleteDocumentById(docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    if (previewDoc?.id === docId) setPreviewDoc(null);
    if (target) {
      await logAction('Suppression document', target.number);
      showToast(`Document ${target.number} supprimé.`);
    }
  };

  const handleSaveClient = async (client: Client) => {
    await saveClient(client);
    setClients((prev) => {
      const exists = prev.some((c) => c.id === client.id);
      const next = exists
        ? prev.map((c) => (c.id === client.id ? client : c))
        : [...prev, client];
      return next.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    });
    await logAction('Fiche client', client.name);
    showToast(`Client « ${client.name} » enregistré.`);
  };

  const handleDeleteClient = async (clientId: string) => {
    const target = clients.find((c) => c.id === clientId);
    await deleteClientById(clientId);
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    if (target) {
      await logAction('Suppression client', target.name);
      showToast(`Client « ${target.name} » retiré.`);
    }
  };

  const handleCreateInvoiceForClient = (client: Client) => {
    setEditingDoc(null);
    setConvertedFrom(null);
    setPrefillClient(client);
    setEditorInitialType('FACTURE');
    setView('editor');
  };

  const handleSaveSettings = async (next: CompanySettings) => {
    await saveSettings(next);
    setSettings(next);
    await logAction('Paramètres entreprise', `Taux du jour : 1 USD = ${formatRate(next.tauxDuJour)} CDF`);
    showToast('Paramètres enregistrés localement.');
  };

  const handleSaveCatalogItem = async (item: CatalogItem) => {
    await saveCatalogItem(item);
    setCatalog((prev) => [...prev, item]);
    showToast(`« ${item.designation} » ajouté au catalogue.`);
  };

  const handleDeleteCatalogItem = async (id: string) => {
    await deleteCatalogItemById(id);
    setCatalog((prev) => prev.filter((c) => c.id !== id));
    showToast('Article retiré du catalogue.');
  };

  const handleExportBackup = async () => {
    if (!security) return;
    const payload = buildBackupPayload({
      settings,
      clients,
      catalog,
      documents,
      counters,
      security,
      auditLog,
    });
    const stamp = getKinshasaDateParts().dateInput;
    const filename = `SAUVEGARDE_ETS_BAM_SERVICES_${stamp}.json`;
    const serialized = JSON.stringify(payload, null, 2);

    if (window.etsBamAPI?.exportBackupJson) {
      const res = await window.etsBamAPI.exportBackupJson(filename, serialized, false);
      if (res.success) {
        await logAction('Export sauvegarde', res.filePath || filename);
        showToast(`Sauvegarde enregistrée : ${filename}`);
      } else if (res.canceled && res.backupPath) {
        showToast('Copie de sécurité enregistrée dans ETS-BAM-Data.', 'info');
      } else if (res.error) {
        showToast(`Erreur d’export : ${res.error}`, 'err');
      }
      return;
    }

    downloadTextFile(filename, serialized, 'application/json');
    await logAction('Export sauvegarde', filename);
    showToast(`Sauvegarde exportée : ${filename}`);
  };

  const handleImportBackup = async (payload: AppBackupPayload, mode: 'replace' | 'merge') => {
    if (!security) return;
    const restored = await restoreBackupData(payload, mode, {
      settings,
      clients,
      catalog,
      documents,
      counters,
      security,
      auditLog,
    });
    setSettings(restored.settings);
    setClients(restored.clients);
    setCatalog(restored.catalog);
    setDocuments(restored.documents);
    setCounters(restored.counters);
    setAuditLog(restored.auditLog);
    await logAction(
      'Import sauvegarde',
      `${mode === 'replace' ? 'Remplacement' : 'Fusion'} (${payload.documents.length} doc.)`
    );
    showToast('Sauvegarde restaurée avec succès.');
  };

  const handleLoadDemo = async () => {
    const demo = buildDemoSeedData(settings.tauxDuJour);
    for (const c of demo.clients) await saveClient(c);
    for (const d of demo.documents) await saveDocument(d);
    const nextCounters = { ...counters, ...demo.counters };
    await saveCounters(nextCounters);

    setClients((prev) => {
      const map = new Map<string, Client>();
      for (const c of prev) map.set(c.id, c);
      for (const c of demo.clients) map.set(c.id, c);
      return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    });
    setDocuments((prev) => {
      const map = new Map<string, InvoiceDocument>();
      for (const d of prev) map.set(d.id, d);
      for (const d of demo.documents) map.set(d.id, d);
      return Array.from(map.values()).sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
    });
    setCounters(nextCounters);
    await logAction('Exemples chargés', '4 documents et 3 clients de démonstration ajoutés.');
    showToast('Exemples chargés — ouvrez une facture pour tester l’aperçu A4, le PDF et le QR code.');
  };

  const handleClearAllData = async () => {
    await clearAllBusinessData();
    setDocuments([]);
    setClients([]);
    setCounters({});
    setAuditLog([]);
    setPreviewDoc(null);
    showToast('Toutes les factures et fiches clients ont été supprimées.', 'info');
  };

  const handleAdminAuthSuccess = async (updatedSecurity: AdminSecurityState) => {
    await saveSecurityState(updatedSecurity);
    setSecurity(updatedSecurity);
    setAdminRole('TECH_ADMIN');
    setAdminModalOpen(false);
    setView('settings');
    await logAction('Connexion Admin Technique', updatedSecurity.adminEmail, 'ADMIN_TECH');
    showToast('Mode Administrateur Technique déverrouillé (5 min d’inactivité max).');
  };

  const handleAdminFailedAttempt = async (updatedSecurity: AdminSecurityState) => {
    await saveSecurityState(updatedSecurity);
    setSecurity(updatedSecurity);
  };

  const handleUpdateAdminPin = async (updatedSecurity: AdminSecurityState) => {
    await saveSecurityState(updatedSecurity);
    setSecurity(updatedSecurity);
    await logAction('Modification code Admin', 'Code d’accès technique mis à jour.', 'ADMIN_TECH');
    showToast('Code administrateur mis à jour.');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <img
            src="./assets/aistudio/LOGO_bams_cbceaf9a.png"
            alt="Logo ETS BAM SERVICES"
            referrerPolicy="no-referrer"
            className="mx-auto h-14 w-14 rounded-full object-contain ring-2 ring-[#E6A800]/60 shadow-sm"
          />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Chargement de la base locale…
          </p>
        </div>
      </div>
    );
  }

  const activeSecurity = security;
  const adminMinLeft = Math.floor(adminRemainingSec / 60);
  const adminSecLeft = adminRemainingSec % 60;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* App Shell hidden during A4 print */}
      <div className={`no-print flex min-h-screen ${previewDoc ? 'pointer-events-none select-none' : ''}`}>
        {/* Mobile Sidebar Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-[#05081F]/55 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar Navigation (Desktop fixed 256px) */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0014E6] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Logo Header with Hidden Admin Trigger (long-press 3.5s or triple-click) */}
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <BrandLogo
              onSecretTrigger={() => {
                if (adminRole === 'TECH_ADMIN') {
                  setView('settings');
                  showToast('Session administrateur déjà active.', 'info');
                } else {
                  setAdminModalOpen(true);
                }
              }}
            />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1 text-white/75 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Fermer le menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Primary Navigation Links */}
          <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Navigation principale">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'editor') {
                      startNewDocument('FACTURE');
                    } else {
                      setView(item.id);
                      setMobileMenuOpen(false);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white/15 text-white shadow-sm ring-1 ring-[#E6A800]'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FFD152]' : 'text-white/75'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Technical Admin Indicator (only when unlocked) */}
          {adminRole === 'TECH_ADMIN' && (
            <div className="mx-3 mb-3 rounded-lg border border-[#E6A800]/50 bg-[#0010B8] p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#FFD152]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin technique
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {String(adminMinLeft).padStart(2, '0')}:{String(adminSecLeft).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => lockAdmin('Session administrateur verrouillée.')}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md bg-white/10 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20"
              >
                <Lock className="h-3 w-3" />
                Verrouiller maintenant
              </button>
            </div>
          )}

          {/* PWA Install Button (hidden automatically in Electron or standalone mode) */}
          <div className="px-3 pb-3">
            <InstallAppButton />
          </div>

          {/* Sidebar Footer: Discrete EK circular monogram */}
          <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
            <div className="min-w-0 text-[11px] leading-snug text-white/75">
              <div className="truncate font-semibold text-white">ETS BAMS SERVICES.EXE</div>
              <div className="truncate">Stockage local · Kinshasa</div>
            </div>
            <EkMonogram
              size={24}
              strokeColor="rgba(251, 191, 36, 0.65)"
              textColor="rgba(251, 191, 36, 0.9)"
              strokeWidth={1.5}
              className="shrink-0"
            />
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Clean Top Bar */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#CBD5E1] bg-white/95 px-5 backdrop-blur sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Ouvrir le menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="truncate text-xs text-slate-500">
                  <span>{settings.raisonSociale}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {clock.dateDisplay} {clock.fullTimeDisplay} (UTC+1)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setView('settings')}
                className="hidden text-xs text-slate-600 hover:text-[#0014E6] sm:inline-flex sm:items-center sm:gap-1.5 whitespace-nowrap"
                title="Modifier le taux du jour"
              >
                <span>Taux :</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  1 USD = {formatRate(settings.tauxDuJour)} CDF
                </span>
              </button>

              {view !== 'editor' && (
                <button
                  type="button"
                  onClick={() => startNewDocument('FACTURE')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E6A800] px-4 py-2 text-xs font-bold text-[#0F172A] transition-colors hover:bg-[#C99100] whitespace-nowrap shrink-0"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Nouveau document
                </button>
              )}
            </div>
          </header>

          {/* View Content */}
          <main className="flex-1 px-5 py-7 sm:px-8">
            <div className="mx-auto max-w-6xl">
              {view === 'dashboard' && (
                <DashboardView
                  documents={documents}
                  clients={clients}
                  settings={settings}
                  onNewDocument={startNewDocument}
                  onPreview={(doc) => setPreviewDoc(doc)}
                  onNavigate={setView}
                  onLoadDemo={handleLoadDemo}
                />
              )}

              {view === 'editor' && (
                <InvoiceEditorView
                  initialType={editorInitialType}
                  editingDoc={editingDoc}
                  prefillClient={prefillClient}
                  convertedFrom={convertedFrom}
                  settings={settings}
                  clients={clients}
                  catalog={catalog}
                  counters={counters}
                  documents={documents}
                  onSaveDocument={handleSaveDocument}
                  onCancel={() => {
                    setEditingDoc(null);
                    setConvertedFrom(null);
                    setPrefillClient(null);
                    setView('dashboard');
                  }}
                />
              )}

              {view === 'history' && (
                <HistoryView
                  documents={documents}
                  settings={settings}
                  onPreview={(doc) => setPreviewDoc(doc)}
                  onEdit={handleEditDocument}
                  onDuplicate={handleDuplicateDocument}
                  onConvert={handleConvertDocument}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteDocument}
                  onNewDocument={startNewDocument}
                />
              )}

              {view === 'clients' && (
                <ClientsView
                  clients={clients}
                  documents={documents}
                  onSaveClient={handleSaveClient}
                  onDeleteClient={handleDeleteClient}
                  onCreateInvoiceForClient={handleCreateInvoiceForClient}
                />
              )}

              {view === 'settings' && activeSecurity && (
                <SettingsView
                  settings={settings}
                  catalog={catalog}
                  documentsCount={documents.length}
                  clientsCount={clients.length}
                  adminRole={adminRole}
                  security={activeSecurity}
                  auditLog={auditLog}
                  onSaveSettings={handleSaveSettings}
                  onSaveCatalogItem={handleSaveCatalogItem}
                  onDeleteCatalogItem={handleDeleteCatalogItem}
                  onExportBackup={handleExportBackup}
                  onImportBackup={handleImportBackup}
                  onUpdateAdminPin={handleUpdateAdminPin}
                  onLockAdmin={() => lockAdmin('Session administrateur verrouillée.')}
                  onClearAllData={handleClearAllData}
                />
              )}
            </div>
          </main>

          {/* Subtle institutional footer with discrete EK circular monogram */}
          <footer className="mt-auto border-t border-[#CBD5E1] bg-white px-5 py-3.5 sm:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div>
                <span className="font-semibold text-slate-700">{settings.raisonSociale}</span>
                {' · '}RCCM : <span className="font-mono">{settings.rccm}</span>
                {' · '}Directrice Générale : {settings.directriceGenerale}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500">Espace opérationnel local</span>
                <EkMonogram
                  size={20}
                  strokeColor="#94A3B8"
                  textColor="#64748B"
                  strokeWidth={1.6}
                />
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* A4 Preview & Print Overlay (visible during @media print) */}
      <DocumentPreviewModal
        doc={previewDoc}
        settings={settings}
        onClose={() => setPreviewDoc(null)}
        onEdit={handleEditDocument}
        onStatusChange={handleStatusChange}
        onConvert={handleConvertDocument}
      />

      {/* Hidden Technical Admin Auth Modal */}
      {activeSecurity && (
        <AdminAuthModal
          open={adminModalOpen}
          security={activeSecurity}
          onClose={() => setAdminModalOpen(false)}
          onSuccess={handleAdminAuthSuccess}
          onFailedAttempt={handleAdminFailedAttempt}
        />
      )}

      {/* Subtle Toast Banner */}
      {toast && (
        <div
          className={`no-print fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-xs font-semibold text-white shadow-lg ${
            toast.kind === 'err'
              ? 'bg-red-700'
              : toast.kind === 'info'
                ? 'bg-[#0010B8]'
                : 'bg-[#0014E6] ring-1 ring-[#E6A800]/60'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
