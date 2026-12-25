import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdminRole,
  AdminSecurityState,
  AppBackupPayload,
  AuditEntry,
  CatalogItem,
  CompanySettings,
  Currency,
} from '../types';
import { parseAndValidateBackup } from '../db/localStore';
import { createId } from '../utils/format';
import { generateSalt, hashSecret } from '../utils/security';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  settings: CompanySettings;
  catalog: CatalogItem[];
  documentsCount: number;
  clientsCount: number;
  adminRole: AdminRole;
  security: AdminSecurityState;
  auditLog: AuditEntry[];
  onSaveSettings: (next: CompanySettings) => void;
  onSaveCatalogItem: (item: CatalogItem) => void;
  onDeleteCatalogItem: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (payload: AppBackupPayload, mode: 'replace' | 'merge') => void;
  onUpdateAdminPin: (nextSecurity: AdminSecurityState) => void;
  onLockAdmin: () => void;
  onClearAllData: () => void;
}

export function SettingsView({
  settings,
  catalog,
  documentsCount,
  clientsCount,
  adminRole,
  security,
  auditLog,
  onSaveSettings,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  onExportBackup,
  onImportBackup,
  onUpdateAdminPin,
  onLockAdmin,
  onClearAllData,
}: SettingsViewProps) {
  const [form, setForm] = useState<CompanySettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  // Catalog form
  const [catDesignation, setCatDesignation] = useState('');
  const [catPrice, setCatPrice] = useState('');
  const [catCategory, setCatCategory] = useState<CatalogItem['category']>('Agence de voyage');

  // Backup import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState('');
  const [pendingBackup, setPendingBackup] = useState<AppBackupPayload | null>(null);

  // Technical admin PIN change
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinError, setPinError] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSaveIdentity = (e: FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      tauxDuJour: Math.max(1, Number(form.tauxDuJour) || 2850),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddCatalog = (e: FormEvent) => {
    e.preventDefault();
    if (!catDesignation.trim()) return;
    onSaveCatalogItem({
      id: createId('cat'),
      designation: catDesignation.trim(),
      defaultPriceUsd: Math.max(0, Number(catPrice) || 0),
      category: catCategory,
    });
    setCatDesignation('');
    setCatPrice('');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const validation = parseAndValidateBackup(content);
      if (!validation.valid || !validation.data) {
        setImportError(validation.error || 'Fichier invalide.');
      } else {
        setPendingBackup(validation.data);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.onerror = () => {
      setImportError('Erreur de lecture du fichier sélectionné.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handlePinUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    setPinError('');
    if (newPin.trim().length < 4) {
      setPinError('Le nouveau code doit contenir au moins 4 caractères.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Les deux codes ne correspondent pas.');
      return;
    }
    const salt = generateSalt();
    const hash = await hashSecret(newPin, salt);
    onUpdateAdminPin({
      ...security,
      pinSalt: salt,
      pinHash: hash,
      isDefaultPin: false,
      failedAttempts: 0,
      lockedUntilIso: null,
      lastUpdatedIso: new Date().toISOString(),
    });
    setNewPin('');
    setConfirmPin('');
    setPinMsg('Code administrateur technique mis à jour avec succès.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="border-b border-[#CBD5E1] pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0014E6]">
          Paramètres & Sauvegarde
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Identité officielle, taux de change local, catalogue et sauvegarde USB 100 % hors ligne
        </p>
      </section>

      {/* USB Backup & Restore */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0014E6] text-[#FFD152]">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0014E6]">
                Sauvegarde locale sur clé USB (.json)
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Stockage 100 % local : {documentsCount} document{documentsCount > 1 ? 's' : ''} ·{' '}
                {clientsCount} client{clientsCount > 1 ? 's' : ''} · {catalog.length} article{catalog.length > 1 ? 's' : ''}.
                Exportez régulièrement votre fichier sur une clé USB externe.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0014E6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0010B8] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Exporter sauvegarde (.json)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={async () => {
                setImportError('');
                if (window.etsBamAPI?.importBackupJson) {
                  const res = await window.etsBamAPI.importBackupJson();
                  if (res.canceled) return;
                  if (!res.success || !res.content) {
                    setImportError(res.error || 'Impossible de lire ce fichier.');
                    return;
                  }
                  const validation = parseAndValidateBackup(res.content);
                  if (!validation.valid || !validation.data) {
                    setImportError(validation.error || 'Fichier invalide.');
                  } else {
                    setPendingBackup(validation.data);
                  }
                  return;
                }
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              Importer sauvegarde (.json)
            </button>

            {typeof window !== 'undefined' && window.etsBamAPI?.openDataDir && (
              <button
                type="button"
                onClick={() => window.etsBamAPI?.openDataDir()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#0014E6] hover:bg-slate-100 whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4" />
                Ouvrir ETS-BAM-Data
              </button>
            )}
          </div>
        </div>

        {importError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {importError}
          </div>
        )}

        {pendingBackup && (
          <div className="mt-4 rounded-lg border border-[#E6A800] bg-[#FFF8E1]/50 p-4">
            <div className="text-sm font-bold text-[#0F172A]">
              Sauvegarde prête à restaurer
            </div>
            <p className="mt-1 text-xs text-slate-700">
              Exportée le {pendingBackup.exportedAtKinshasa} · {pendingBackup.documents.length}{' '}
              document(s), {pendingBackup.clients.length} client(s), {pendingBackup.catalog.length}{' '}
              article(s).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onImportBackup(pendingBackup, 'merge');
                  setPendingBackup(null);
                }}
                className="rounded-lg bg-[#0014E6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0010B8]"
              >
                Fusionner avec mes données
              </button>
              <button
                type="button"
                onClick={() => {
                  onImportBackup(pendingBackup, 'replace');
                  setPendingBackup(null);
                }}
                className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Remplacer toute la base locale
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-white"
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Official Company Identity */}
      <form onSubmit={handleSaveIdentity} className="rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0014E6]">
              Identité officielle de l’entreprise
            </h2>
            <p className="text-xs text-slate-500">
              Ces mentions apparaissent automatiquement sur l’en-tête et le pied de page A4
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" />
              Enregistré
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Raison sociale
            </label>
            <input
              type="text"
              value={form.raisonSociale}
              onChange={(e) => setForm({ ...form, raisonSociale: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Enseigne / Activités
            </label>
            <input
              type="text"
              value={form.enseigne}
              onChange={(e) => setForm({ ...form, enseigne: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">RCCM</label>
            <input
              type="text"
              value={form.rccm}
              onChange={(e) => setForm({ ...form, rccm: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ID.NAT</label>
            <input
              type="text"
              value={form.idNat}
              onChange={(e) => setForm({ ...form, idNat: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Adresse complète
            </label>
            <input
              type="text"
              value={form.adresse}
              onChange={(e) => setForm({ ...form, adresse: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Téléphone / WhatsApp
            </label>
            <input
              type="text"
              value={form.telephone}
              onChange={(e) => setForm({ ...form, telephone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Compte bancaire
            </label>
            <input
              type="text"
              value={form.compteBancaire}
              onChange={(e) => setForm({ ...form, compteBancaire: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Directrice Générale
            </label>
            <input
              type="text"
              value={form.directriceGenerale}
              onChange={(e) => setForm({ ...form, directriceGenerale: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Devise par défaut
              </label>
              <select
                value={form.defaultCurrency}
                onChange={(e) =>
                  setForm({ ...form, defaultCurrency: e.target.value as Currency })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
              >
                <option value="USD">USD ($)</option>
                <option value="CDF">CDF (FC)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Taux du jour (CDF)
              </label>
              <input
                type="number"
                min={1}
                step="1"
                value={form.tauxDuJour}
                onChange={(e) =>
                  setForm({ ...form, tauxDuJour: Math.max(1, Number(e.target.value) || 0) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0014E6] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mention par défaut en bas des documents
            </label>
            <textarea
              rows={2}
              value={form.defaultNotes}
              onChange={(e) => setForm({ ...form, defaultNotes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0014E6] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0010B8]"
          >
            <Save className="h-4 w-4" />
            Enregistrer les paramètres
          </button>
        </div>
      </form>

      {/* Reusable Catalog of Articles / Services */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-bold text-[#0014E6]">
            Catalogue rapide (Articles & Services)
          </h2>
          <p className="text-xs text-slate-500">
            Modèles réutilisables lors de la création de vos factures et devis (prix de référence en USD)
          </p>
        </div>

        <form onSubmit={handleAddCatalog} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={catDesignation}
            onChange={(e) => setCatDesignation(e.target.value)}
            placeholder="Désignation du service ou article"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none sm:col-span-5"
          />
          <select
            value={catCategory}
            onChange={(e) => setCatCategory(e.target.value as CatalogItem['category'])}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none sm:col-span-3"
          >
            <option value="Agence de voyage">Agence de voyage</option>
            <option value="Boutique">Boutique</option>
            <option value="Services">Services</option>
          </select>
          <input
            type="number"
            min={0}
            step="0.01"
            value={catPrice}
            onChange={(e) => setCatPrice(e.target.value)}
            placeholder="Prix USD"
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0014E6] focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0014E6] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0010B8] sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter
          </button>
        </form>

        <div className="divide-y divide-slate-100 rounded-lg border border-slate-100">
          {catalog.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-800">{item.designation}</div>
                <div className="text-xs text-slate-400">{item.category}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                  {item.defaultPriceUsd.toFixed(2)} USD
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteCatalogItem(item.id)}
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="Supprimer l’article"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Unlocked Technical Admin Governance Section */}
      {adminRole === 'TECH_ADMIN' && (
        <section className="rounded-xl border border-[#E6A800] bg-white p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0014E6] text-[#FFD152]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0014E6]">
                  Panneau Administrateur Technique
                </h2>
                <p className="font-mono text-xs text-slate-500">{security.adminEmail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLockAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Lock className="h-3.5 w-3.5" />
              Verrouiller la session
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Change Admin PIN */}
            <form onSubmit={handlePinUpdate} className="space-y-3">
              <h3 className="text-xs font-bold text-[#0F172A]">
                Modifier le code d’accès administrateur
              </h3>
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Nouveau code (min. 4 caractères)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
              />
              <input
                type="password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Confirmer le nouveau code"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
              />
              {pinError && <p className="text-xs font-medium text-red-600">{pinError}</p>}
              {pinMsg && <p className="text-xs font-medium text-[#15803D]">{pinMsg}</p>}
              <button
                type="submit"
                className="rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0010B8]"
              >
                Mettre à jour le code
              </button>
            </form>

            {/* Technical Reset Zone */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#0F172A]">Maintenance de la base locale</h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Efface toutes les factures, devis, reçus, clients et le journal local tout en
                conservant les coordonnées officielles d’ETS BAM SERVICES. Pensez à exporter une
                sauvegarde USB avant toute suppression.
              </p>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vider toutes les factures & clients
              </button>
            </div>
          </div>

          {/* Local Audit Log */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="mb-3 text-xs font-bold text-[#0F172A]">
              Journal local d’activité ({auditLog.length})
            </h3>
            {auditLog.length === 0 ? (
              <p className="text-xs text-slate-400">Aucune entrée enregistrée.</p>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Horodatage (Kinshasa)</th>
                      <th className="px-3 py-2">Acteur</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Détails</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLog.slice(0, 40).map((entry) => (
                      <tr key={entry.id}>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {entry.kinshasaStamp}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-700 whitespace-nowrap">
                          {entry.actor === 'ADMIN_TECH' ? 'Admin technique' : 'Opérationnel'}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                          {entry.action}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{entry.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Réinitialiser les données métier ?"
        message="Toutes les factures, devis, proformas, reçus, clients et compteurs de numérotation seront supprimés définitivement de cet ordinateur."
        confirmLabel="Tout effacer"
        destructive
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          onClearAllData();
          setResetConfirmOpen(false);
        }}
      />
    </div>
  );
}
