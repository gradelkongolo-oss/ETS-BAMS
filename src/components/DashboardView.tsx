import {
  ArrowRight,
  Eye,
  FilePlus2,
  Receipt,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '../constants/defaults';
import { Client, CompanySettings, DocumentType, InvoiceDocument, NavView } from '../types';
import { convertAmount, formatMoney, formatRate } from '../utils/format';

interface DashboardViewProps {
  documents: InvoiceDocument[];
  clients: Client[];
  settings: CompanySettings;
  onNewDocument: (type: DocumentType) => void;
  onPreview: (doc: InvoiceDocument) => void;
  onNavigate: (view: NavView) => void;
  onLoadDemo: () => void;
}

export function DashboardView({
  documents,
  clients,
  settings,
  onNewDocument,
  onPreview,
  onNavigate,
  onLoadDemo,
}: DashboardViewProps) {
  const rate = settings.tauxDuJour > 0 ? settings.tauxDuJour : 2850;

  // Aggregate revenues strictly from non-cancelled FACTURE & RECU converted into default currency
  const calcEquivalentTotal = (docs: InvoiceDocument[]) =>
    docs.reduce((sum, d) => {
      const target = settings.defaultCurrency;
      return sum + convertAmount(d.netTotal, d.currency, target, d.exchangeRate || rate);
    }, 0);

  const paidDocs = documents.filter(
    (d) => d.status === 'PAYEE' && (d.type === 'FACTURE' || d.type === 'RECU')
  );
  const pendingDocs = documents.filter(
    (d) => d.status === 'EN_ATTENTE' && (d.type === 'FACTURE' || d.type === 'PROFORMA' || d.type === 'DEVIS')
  );
  const quoteCount = documents.filter((d) => d.type === 'DEVIS' || d.type === 'PROFORMA').length;

  const totalPaid = calcEquivalentTotal(paidDocs);
  const totalPending = calcEquivalentTotal(pendingDocs);
  const secondaryCurrency = settings.defaultCurrency === 'USD' ? 'CDF' : 'USD';
  const totalPaidSecondary = convertAmount(totalPaid, settings.defaultCurrency, secondaryCurrency, rate);

  const recentDocs = documents.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Executive Welcome + Quick Document Launch */}
      <section className="flex flex-col justify-between gap-6 border-b border-[#CBD5E1] pb-6 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {settings.raisonSociale} · {settings.enseigne}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0014E6] sm:text-3xl">
            Tableau de bord
          </h1>
          <p className="text-sm text-slate-600">
            Facturation locale sans TVA · Taux du jour :{' '}
            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
              1 USD = {formatRate(settings.tauxDuJour)} CDF
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNewDocument('FACTURE')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E6A800] px-4 py-2.5 text-xs font-bold text-[#0F172A] transition-colors hover:bg-[#C99100] whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" />
            Nouvelle facture
          </button>
          <button
            type="button"
            onClick={() => onNewDocument('PROFORMA')}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            Proforma
          </button>
          <button
            type="button"
            onClick={() => onNewDocument('DEVIS')}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            Devis
          </button>
          <button
            type="button"
            onClick={() => onNewDocument('RECU')}
            className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            Reçu
          </button>
        </div>
      </section>

      {/* Clean KPI Row (single elevation, tabular numerals, zero pills) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Encaissé (Factures & reçus)</span>
            <Wallet className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
            {formatMoney(totalPaid, settings.defaultCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            ≈ {formatMoney(totalPaidSecondary, secondaryCurrency)} · {paidDocs.length} réglé{paidDocs.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>En attente de règlement</span>
            <Receipt className="h-4 w-4 text-[#9A6B00]" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
            {formatMoney(totalPending, settings.defaultCurrency)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {pendingDocs.length} document{pendingDocs.length > 1 ? 's' : ''} en cours
          </div>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Documents émis</span>
            <FilePlus2 className="h-4 w-4 text-[#0F172A]" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
            {documents.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Dont {quoteCount} devis / proforma{quoteCount > 1 ? 's' : ''}
          </div>
        </div>

        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Carnet clients local</span>
            <Users className="h-4 w-4 text-[#9A6B00]" />
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
            {clients.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="font-medium text-[#0F172A] underline-offset-2 hover:underline"
            >
              Gérer les clients
            </button>
          </div>
        </div>
      </section>

      {/* Recent Documents Table */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0014E6]">
              Documents récents
            </h2>
            <p className="text-xs text-slate-500">
              Dernières opérations enregistrées sur cet ordinateur (heure de Kinshasa)
            </p>
          </div>
          {documents.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] hover:text-[#9A6B00] whitespace-nowrap"
            >
              Tout voir
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {recentDocs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Receipt className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-[#0014E6]">
              Aucun document pour le moment
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Créez votre première facture, proforma, devis ou reçu de paiement. Toutes vos données
              restent enregistrées localement sur votre poste.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNewDocument('FACTURE')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0010B8] whitespace-nowrap"
              >
                <FilePlus2 className="h-4 w-4" />
                Créer ma première facture
              </button>
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9A6B00]" />
                Charger des exemples de démonstration
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Numéro</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Date (Kinshasa)</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Net à payer</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentDocs.map((doc) => {
                  const typeMeta = DOCUMENT_TYPE_META[doc.type];
                  const statusMeta = DOCUMENT_STATUS_META[doc.status];
                  return (
                    <tr key={doc.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                        {doc.number}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {typeMeta.shortLabel}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">
                          {doc.client.name || 'Client comptoir'}
                        </div>
                        {doc.client.commune && (
                          <div className="text-xs text-slate-400">C/{doc.client.commune}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {doc.kinshasaDateDisplay} · {doc.kinshasaTimeDisplay}
                      </td>
                      <td className={`px-4 py-3.5 text-xs font-semibold whitespace-nowrap ${statusMeta.textClass}`}>
                        {statusMeta.label}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(doc.netTotal, doc.currency)}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreview(doc)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Aperçu A4
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Subtle Company Identity Summary */}
      <section className="grid grid-cols-1 gap-4 border-t border-[#CBD5E1] pt-6 text-xs text-slate-500 md:grid-cols-3">
        <div>
          <span className="font-semibold text-slate-700">Siège & Adresse :</span>{' '}
          {settings.adresse}
        </div>
        <div>
          <span className="font-semibold text-slate-700">Identifiants officiels :</span>{' '}
          <span className="font-mono">{settings.rccm}</span> · ID.NAT{' '}
          <span className="font-mono">{settings.idNat}</span>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Direction & Banque :</span>{' '}
          {settings.directriceGenerale} · Compte{' '}
          <span className="font-mono">{settings.compteBancaire}</span>
        </div>
      </section>
    </div>
  );
}
