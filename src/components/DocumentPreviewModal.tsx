import { useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  Download,
  MessageCircle,
  Pencil,
  Printer,
  X,
} from 'lucide-react';
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '../constants/defaults';
import { CompanySettings, DocumentStatus, DocumentType, InvoiceDocument } from '../types';
import { buildWhatsAppMessage, buildWhatsAppUrl } from '../utils/format';
import { generateDocumentPdf } from '../utils/pdfGenerator';
import { DocumentA4Sheet } from './DocumentA4Sheet';

interface DocumentPreviewModalProps {
  doc: InvoiceDocument | null;
  settings: CompanySettings;
  onClose: () => void;
  onEdit: (doc: InvoiceDocument) => void;
  onStatusChange: (docId: string, status: DocumentStatus) => void;
  onConvert: (doc: InvoiceDocument, targetType: DocumentType) => void;
}

export function DocumentPreviewModal({
  doc,
  settings,
  onClose,
  onEdit,
  onStatusChange,
  onConvert,
}: DocumentPreviewModalProps) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!doc) return null;

  const waUrl = buildWhatsAppUrl(doc, settings);
  const meta = DOCUMENT_TYPE_META[doc.type];

  const handlePrint = async () => {
    if (window.etsBamAPI?.printA4) {
      await window.etsBamAPI.printA4(false);
      return;
    }
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await generateDocumentPdf(doc, settings);
    } finally {
      setPdfBusy(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppMessage(doc, settings));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in some contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#05081F]/75 backdrop-blur-[2px] print-only-container"
      role="dialog"
      aria-modal="true"
    >
      {/* Toolbar hidden when printing */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[#0014E6] px-5 py-3 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold font-display">
              <span className="truncate">{meta.label}</span>
              <span className="font-mono text-[#FFD152]">{doc.number}</span>
            </div>
            <div className="truncate text-xs text-white/80">
              {doc.client.name || 'Client comptoir'} · {doc.kinshasaDateDisplay} à {doc.kinshasaTimeDisplay} (UTC+1)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status quick selector */}
          <select
            aria-label="Statut du document"
            value={doc.status}
            onChange={(e) => onStatusChange(doc.id, e.target.value as DocumentStatus)}
            className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-2 text-xs font-semibold text-white focus:border-[#E6A800] focus:outline-none"
          >
            {Object.entries(DOCUMENT_STATUS_META).map(([key, info]) => (
              <option key={key} value={key} className="text-slate-900">
                Statut : {info.label}
              </option>
            ))}
          </select>

          {/* Convert actions */}
          {(doc.type === 'DEVIS' || doc.type === 'PROFORMA') && (
            <button
              type="button"
              onClick={() => onConvert(doc, 'FACTURE')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Convertir en facture
            </button>
          )}
          {doc.type === 'FACTURE' && (
            <button
              type="button"
              onClick={() => onConvert(doc, 'RECU')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Émettre un reçu
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit(doc)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5" />
            Modifier
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            title="Copier le texte WhatsApp"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#FFD152]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copié' : 'Copier résumé'}
          </button>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={pdfBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#0014E6] hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {pdfBusy ? 'Génération…' : 'Enregistrer en PDF'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6A800] px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#C99100] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimer A4
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Fermer l’aperçu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 canvas */}
      <div className="print-reset-scroll flex-1 overflow-auto p-6 sm:p-10">
        <div className="mx-auto max-w-[210mm]">
          <DocumentA4Sheet doc={doc} settings={settings} />
        </div>
      </div>
    </div>
  );
}
