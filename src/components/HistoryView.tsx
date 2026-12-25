import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Copy,
  Eye,
  FilePlus2,
  MessageCircle,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '../constants/defaults';
import {
  CompanySettings,
  DocumentStatus,
  DocumentType,
  InvoiceDocument,
} from '../types';
import { buildWhatsAppUrl, formatMoney } from '../utils/format';
import { isoToKinshasaDateInput } from '../utils/kinshasaTime';
import { ConfirmDialog } from './ConfirmDialog';

interface HistoryViewProps {
  documents: InvoiceDocument[];
  settings: CompanySettings;
  onPreview: (doc: InvoiceDocument) => void;
  onEdit: (doc: InvoiceDocument) => void;
  onDuplicate: (doc: InvoiceDocument) => void;
  onConvert: (doc: InvoiceDocument, targetType: DocumentType) => void;
  onStatusChange: (docId: string, status: DocumentStatus) => void;
  onDelete: (docId: string) => void;
  onNewDocument: (type: DocumentType) => void;
}

export function HistoryView({
  documents,
  settings,
  onPreview,
  onEdit,
  onDuplicate,
  onConvert,
  onStatusChange,
  onDelete,
  onNewDocument,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<InvoiceDocument | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (typeFilter !== 'ALL' && doc.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && doc.status !== statusFilter) return false;

      if (dateFrom || dateTo) {
        const docDay = isoToKinshasaDateInput(doc.createdAtIso);
        if (dateFrom && docDay < dateFrom) return false;
        if (dateTo && docDay > dateTo) return false;
      }

      if (!q) return true;
      return (
        doc.number.toLowerCase().includes(q) ||
        doc.client.name.toLowerCase().includes(q) ||
        doc.client.commune.toLowerCase().includes(q) ||
        doc.lines.some((l) => l.designation.toLowerCase().includes(q))
      );
    });
  }, [documents, query, typeFilter, statusFilter, dateFrom, dateTo]);

  const hasFilters = Boolean(query || typeFilter !== 'ALL' || statusFilter !== 'ALL' || dateFrom || dateTo);

  const resetFilters = () => {
    setQuery('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#CBD5E1] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0014E6]">
            Historique des documents
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {filtered.length} document{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''} sur {documents.length} enregistré{documents.length > 1 ? 's' : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNewDocument('FACTURE')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E6A800] px-4 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-[#C99100] whitespace-nowrap"
        >
          <FilePlus2 className="h-4 w-4" />
          Nouveau document
        </button>
      </section>

      {/* Filters bar */}
      <section className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="N°, client, commune ou désignation…"
              className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-9 pr-3 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filtrer par type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#0014E6] focus:outline-none"
            >
              <option value="ALL">Tous les types</option>
              {(Object.keys(DOCUMENT_TYPE_META) as DocumentType[]).map((t) => (
                <option key={t} value={t}>
                  {DOCUMENT_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#0014E6] focus:outline-none"
            >
              <option value="ALL">Tous les statuts</option>
              {(Object.keys(DOCUMENT_STATUS_META) as DocumentStatus[]).map((s) => (
                <option key={s} value={s}>
                  {DOCUMENT_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Date de début"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-slate-700 focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="Date de fin"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-slate-700 focus:border-[#0014E6] focus:outline-none"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-[#0F172A] hover:underline"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </section>

      {/* Table */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-bold text-[#0014E6]">
              {documents.length === 0 ? 'Aucun document enregistré' : 'Aucun résultat pour ces filtres'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {documents.length === 0
                ? 'Vos factures, proformas, devis et reçus apparaîtront ici.'
                : 'Modifiez votre recherche ou les dates pour afficher d’autres documents.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3">Numéro</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3">Date (UTC+1)</th>
                  <th className="px-3 py-3">Statut</th>
                  <th className="px-3 py-3 text-right">Net à payer</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => {
                  const typeMeta = DOCUMENT_TYPE_META[doc.type];
                  const statusMeta = DOCUMENT_STATUS_META[doc.status];
                  const waUrl = buildWhatsAppUrl(doc, settings);

                  return (
                    <tr key={doc.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                        <div>{doc.number}</div>
                        {doc.referenceDocNumber && (
                          <div className="text-[10px] font-normal text-slate-400">
                            Réf. {doc.referenceDocNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {typeMeta.shortLabel}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-800">
                          {doc.client.name || 'Client comptoir'}
                        </div>
                        {doc.client.commune && (
                          <div className="text-[11px] text-slate-400">C/{doc.client.commune}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {doc.kinshasaDateDisplay}
                        <span className="ml-1 text-slate-400">{doc.kinshasaTimeDisplay}</span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          aria-label={`Statut de ${doc.number}`}
                          value={doc.status}
                          onChange={(e) => onStatusChange(doc.id, e.target.value as DocumentStatus)}
                          className={`rounded-md border border-transparent bg-transparent py-1 pr-1 text-xs font-semibold focus:border-slate-300 focus:bg-white focus:outline-none ${statusMeta.textClass}`}
                        >
                          {(Object.keys(DOCUMENT_STATUS_META) as DocumentStatus[]).map((s) => (
                            <option key={s} value={s} className="text-slate-900">
                              {DOCUMENT_STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(doc.netTotal, doc.currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreview(doc)}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]"
                            title="Aperçu A4 / Imprimer / PDF"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-md p-1.5 text-[#15803D] hover:bg-green-50"
                            title="Partager sur WhatsApp"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                          {(doc.type === 'DEVIS' || doc.type === 'PROFORMA') && (
                            <button
                              type="button"
                              onClick={() => onConvert(doc, 'FACTURE')}
                              className="rounded-md p-1.5 text-[#9A6B00] hover:bg-[#FFF8E1]"
                              title="Convertir en facture définitive"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                            </button>
                          )}
                          {doc.type === 'FACTURE' && (
                            <button
                              type="button"
                              onClick={() => onConvert(doc, 'RECU')}
                              className="rounded-md p-1.5 text-[#15803D] hover:bg-green-50"
                              title="Émettre un reçu de paiement"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit(doc)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
                            title="Modifier"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(doc)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
                            title="Dupliquer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Supprimer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce document ?"
        message={`Le document ${deleteTarget?.number ?? ''} (${deleteTarget?.client.name ?? ''}) sera définitivement supprimé de la base locale de cet ordinateur.`}
        confirmLabel="Supprimer définitivement"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
