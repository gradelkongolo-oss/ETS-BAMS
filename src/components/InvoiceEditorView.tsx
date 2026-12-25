import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Eye,
  Plus,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  DOCUMENT_STATUS_META,
  DOCUMENT_TYPE_META,
  KINSHASA_COMMUNES,
  PAYMENT_METHODS,
} from '../constants/defaults';
import { previewNextDocumentNumber } from '../db/localStore';
import {
  CatalogItem,
  Client,
  CompanySettings,
  Currency,
  DiscountType,
  DocumentStatus,
  DocumentType,
  InvoiceDocument,
  InvoiceLine,
} from '../types';
import {
  calculateDocumentTotals,
  convertAmount,
  createId,
  formatMoney,
} from '../utils/format';
import { getKinshasaDateParts } from '../utils/kinshasaTime';
import { amountToFrenchWords } from '../utils/numberToWordsFr';

interface InvoiceEditorViewProps {
  initialType: DocumentType;
  editingDoc: InvoiceDocument | null;
  prefillClient: Client | null;
  convertedFrom: { source: InvoiceDocument; targetType: DocumentType } | null;
  settings: CompanySettings;
  clients: Client[];
  catalog: CatalogItem[];
  counters: Record<string, number>;
  documents: InvoiceDocument[];
  onSaveDocument: (
    doc: InvoiceDocument,
    meta: { counterKey?: string; nextSeq?: number; saveNewClient?: Client; updatedRate?: number; openPreview: boolean }
  ) => void;
  onCancel: () => void;
}

export function InvoiceEditorView({
  initialType,
  editingDoc,
  prefillClient,
  convertedFrom,
  settings,
  clients,
  catalog,
  counters,
  documents,
  onSaveDocument,
  onCancel,
}: InvoiceEditorViewProps) {
  const [docType, setDocType] = useState<DocumentType>(initialType);
  const [status, setStatus] = useState<DocumentStatus>(DOCUMENT_TYPE_META[initialType].defaultStatus);
  const [currency, setCurrency] = useState<Currency>(settings.defaultCurrency);
  const [exchangeRate, setExchangeRate] = useState<number>(settings.tauxDuJour);
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [referenceDocNumber, setReferenceDocNumber] = useState<string>('');

  // Client fields
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientCommune, setClientCommune] = useState('Lingwala');
  const [clientLandmark, setClientLandmark] = useState('');
  const [saveClientToBook, setSaveClientToBook] = useState(false);

  // Line items
  const [lines, setLines] = useState<InvoiceLine[]>([
    { id: createId('line'), designation: '', quantity: 1, unitPrice: 0 },
  ]);

  // Discount (NO TAX / NO TVA)
  const [discountType, setDiscountType] = useState<DiscountType>('NONE');
  const [discountValue, setDiscountValue] = useState<number>(0);

  const [notes, setNotes] = useState<string>(settings.defaultNotes);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Hydrate when switching between New, Edit, Prefill, or Convert
  useEffect(() => {
    setErrorMsg('');
    if (editingDoc) {
      setDocType(editingDoc.type);
      setStatus(editingDoc.status);
      setCurrency(editingDoc.currency);
      setExchangeRate(editingDoc.exchangeRate || settings.tauxDuJour);
      setPaymentMethod(editingDoc.paymentMethod || PAYMENT_METHODS[0]);
      setReferenceDocNumber(editingDoc.referenceDocNumber || '');
      setSelectedClientId(editingDoc.client.id || '');
      setClientName(editingDoc.client.name);
      setClientPhone(editingDoc.client.phone);
      setClientCommune(editingDoc.client.commune || 'Lingwala');
      setClientLandmark(editingDoc.client.landmark || '');
      setSaveClientToBook(false);
      setLines(
        editingDoc.lines.length > 0
          ? editingDoc.lines.map((l) => ({ ...l }))
          : [{ id: createId('line'), designation: '', quantity: 1, unitPrice: 0 }]
      );
      setDiscountType(editingDoc.discountType);
      setDiscountValue(editingDoc.discountValue);
      setNotes(editingDoc.notes);
      return;
    }

    if (convertedFrom) {
      const { source, targetType } = convertedFrom;
      setDocType(targetType);
      setStatus(DOCUMENT_TYPE_META[targetType].defaultStatus);
      setCurrency(source.currency);
      setExchangeRate(source.exchangeRate || settings.tauxDuJour);
      setPaymentMethod(source.paymentMethod || PAYMENT_METHODS[0]);
      setReferenceDocNumber(source.number);
      setSelectedClientId(source.client.id || '');
      setClientName(source.client.name);
      setClientPhone(source.client.phone);
      setClientCommune(source.client.commune || 'Lingwala');
      setClientLandmark(source.client.landmark || '');
      setSaveClientToBook(false);
      setLines(source.lines.map((l) => ({ ...l, id: createId('line') })));
      setDiscountType(source.discountType);
      setDiscountValue(source.discountValue);
      setNotes(source.notes);
      return;
    }

    setDocType(initialType);
    setStatus(DOCUMENT_TYPE_META[initialType].defaultStatus);
    setCurrency(settings.defaultCurrency);
    setExchangeRate(settings.tauxDuJour);
    setPaymentMethod(PAYMENT_METHODS[0]);
    setReferenceDocNumber('');
    if (prefillClient) {
      setSelectedClientId(prefillClient.id);
      setClientName(prefillClient.name);
      setClientPhone(prefillClient.phone);
      setClientCommune(prefillClient.commune || 'Lingwala');
      setClientLandmark(prefillClient.landmark || '');
    } else {
      setSelectedClientId('');
      setClientName('');
      setClientPhone('+243');
      setClientCommune('Lingwala');
      setClientLandmark('');
    }
    setSaveClientToBook(false);
    setLines([{ id: createId('line'), designation: '', quantity: 1, unitPrice: 0 }]);
    setDiscountType('NONE');
    setDiscountValue(0);
    setNotes(settings.defaultNotes);
  }, [editingDoc, convertedFrom, prefillClient, initialType, settings.defaultCurrency, settings.tauxDuJour, settings.defaultNotes]);

  const nextNumInfo = useMemo(() => {
    if (editingDoc && editingDoc.type === docType) {
      return { number: editingDoc.number, counterKey: undefined, nextSeq: undefined };
    }
    return previewNextDocumentNumber(docType, counters, documents);
  }, [editingDoc, docType, counters, documents]);

  const totals = useMemo(
    () => calculateDocumentTotals(lines, discountType, discountValue, currency),
    [lines, discountType, discountValue, currency]
  );

  const amountWords = useMemo(
    () => amountToFrenchWords(totals.netTotal, currency),
    [totals.netTotal, currency]
  );

  const secondaryCurrency: Currency = currency === 'USD' ? 'CDF' : 'USD';
  const equivalentTotal = convertAmount(
    totals.netTotal,
    currency,
    secondaryCurrency,
    exchangeRate || settings.tauxDuJour
  );

  const handleSelectClient = (clientId: string) => {
    setSelectedClientId(clientId);
    if (!clientId) return;
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setClientName(found.name);
      setClientPhone(found.phone);
      setClientCommune(found.commune || 'Lingwala');
      setClientLandmark(found.landmark || '');
      setSaveClientToBook(false);
    }
  };

  const handleSwitchCurrency = (targetCurrency: Currency) => {
    if (targetCurrency === currency) return;
    const rate = exchangeRate > 0 ? exchangeRate : settings.tauxDuJour;
    setLines((prev) =>
      prev.map((line) => ({
        ...line,
        unitPrice: convertAmount(line.unitPrice, currency, targetCurrency, rate),
      }))
    );
    if (discountType === 'AMOUNT' && discountValue > 0) {
      setDiscountValue(convertAmount(discountValue, currency, targetCurrency, rate));
    }
    setCurrency(targetCurrency);
  };

  const handleTypeChange = (nextType: DocumentType) => {
    setDocType(nextType);
    if (!editingDoc) {
      setStatus(DOCUMENT_TYPE_META[nextType].defaultStatus);
    }
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: createId('line'), designation: '', quantity: 1, unitPrice: 0 },
    ]);
  };

  const addCatalogItem = (itemId: string) => {
    if (!itemId) return;
    const item = catalog.find((c) => c.id === itemId);
    if (!item) return;
    const price =
      currency === 'USD'
        ? item.defaultPriceUsd
        : convertAmount(item.defaultPriceUsd, 'USD', 'CDF', exchangeRate || settings.tauxDuJour);

    setLines((prev) => {
      const onlyEmpty =
        prev.length === 1 && !prev[0].designation.trim() && prev[0].unitPrice === 0;
      const newLine: InvoiceLine = {
        id: createId('line'),
        designation: item.designation,
        quantity: 1,
        unitPrice: price,
      };
      return onlyEmpty ? [newLine] : [...prev, newLine];
    });
  };

  const updateLine = (id: string, patch: Partial<InvoiceLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== id)));
  };

  const submitDocument = (openPreview: boolean) => {
    setErrorMsg('');

    const validLines = lines.filter((l) => l.designation.trim().length > 0);
    if (validLines.length === 0) {
      setErrorMsg('Veuillez saisir au moins une ligne avec une désignation.');
      return;
    }

    if (!clientName.trim()) {
      setErrorMsg('Veuillez indiquer le nom du client ou de l’entreprise.');
      return;
    }

    const now = new Date();
    const kin = getKinshasaDateParts(now);

    const isSameNumber = Boolean(editingDoc && editingDoc.type === docType);
    const createdAtIso = isSameNumber && editingDoc ? editingDoc.createdAtIso : now.toISOString();
    const kinDisplay = isSameNumber && editingDoc
      ? {
          dateDisplay: editingDoc.kinshasaDateDisplay,
          timeDisplay: editingDoc.kinshasaTimeDisplay,
        }
      : { dateDisplay: kin.dateDisplay, timeDisplay: kin.timeDisplay };

    let clientId = selectedClientId || undefined;
    let newClient: Client | undefined;
    if (!selectedClientId && saveClientToBook && clientName.trim()) {
      newClient = {
        id: createId('cli'),
        name: clientName.trim(),
        phone: clientPhone.trim(),
        commune: clientCommune.trim(),
        landmark: clientLandmark.trim(),
        createdAtIso: now.toISOString(),
      };
      clientId = newClient.id;
    }

    const finalTotals = calculateDocumentTotals(validLines, discountType, discountValue, currency);

    const savedDoc: InvoiceDocument = {
      id: editingDoc ? editingDoc.id : createId('doc'),
      number: nextNumInfo.number,
      type: docType,
      status,
      currency,
      exchangeRate: exchangeRate > 0 ? exchangeRate : settings.tauxDuJour,
      client: {
        id: clientId,
        name: clientName.trim(),
        phone: clientPhone.trim(),
        commune: clientCommune.trim(),
        landmark: clientLandmark.trim(),
      },
      lines: validLines.map((l) => ({
        ...l,
        designation: l.designation.trim(),
        quantity: Math.max(0, Number(l.quantity) || 0),
        unitPrice: Math.max(0, Number(l.unitPrice) || 0),
      })),
      discountType,
      discountValue: discountType === 'NONE' ? 0 : Math.max(0, Number(discountValue) || 0),
      subtotal: finalTotals.subtotal,
      discountAmount: finalTotals.discountAmount,
      netTotal: finalTotals.netTotal,
      paymentMethod: docType === 'RECU' ? paymentMethod : undefined,
      referenceDocNumber: referenceDocNumber.trim() || undefined,
      notes: notes.trim(),
      createdAtIso,
      kinshasaDateDisplay: kinDisplay.dateDisplay,
      kinshasaTimeDisplay: kinDisplay.timeDisplay,
      updatedAtIso: now.toISOString(),
    };

    onSaveDocument(savedDoc, {
      counterKey: nextNumInfo.counterKey,
      nextSeq: nextNumInfo.nextSeq,
      saveNewClient: newClient,
      updatedRate: exchangeRate > 0 ? exchangeRate : undefined,
      openPreview,
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitDocument(true);
  };

  return (
    <form onSubmit={handleFormSubmit} className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#CBD5E1] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {editingDoc
              ? `Modification de ${editingDoc.number}`
              : convertedFrom
                ? `Conversion depuis ${convertedFrom.source.number}`
                : 'Facturation hors taxe (sans TVA)'}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0014E6]">
            {DOCUMENT_TYPE_META[docType].label}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Numéro attribué :</span>
            <span className="font-mono font-bold text-[#9A6B00]">{nextNumInfo.number}</span>
            <span>·</span>
            <span>Fuseau : Africa/Kinshasa (UTC+1)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => submitDocument(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0014E6] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Enregistrer
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0010B8] whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5" />
            Enregistrer & Aperçu A4
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Document Controls: Type, Currency Toggle, Exchange Rate, Status */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Type de document
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:grid-cols-4">
            {(Object.keys(DOCUMENT_TYPE_META) as DocumentType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleTypeChange(type)}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  docType === type
                    ? 'bg-[#0014E6] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {DOCUMENT_TYPE_META[type].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Devise & conversion instantanée
          </label>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleSwitchCurrency('USD')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                currency === 'USD'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              USD ($)
            </button>
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <button
              type="button"
              onClick={() => handleSwitchCurrency('CDF')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                currency === 'CDF'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              CDF (FC)
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="taux-du-jour"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Taux du jour (1 USD)
          </label>
          <div className="relative">
            <input
              id="taux-du-jour"
              type="number"
              min={1}
              step="1"
              value={exchangeRate}
              onChange={(e) => setExchangeRate(Math.max(1, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-11 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-[#0014E6] focus:outline-none"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] font-semibold text-slate-400">
              CDF
            </span>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="doc-status"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Statut
          </label>
          <select
            id="doc-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as DocumentStatus)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#0014E6] focus:outline-none"
          >
            {Object.entries(DOCUMENT_STATUS_META).map(([key, info]) => (
              <option key={key} value={key}>
                {info.label}
              </option>
            ))}
          </select>
        </div>

        {docType === 'RECU' && (
          <div className="border-t border-slate-100 pt-3 sm:col-span-2 lg:col-span-12">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-slate-700">Mode de paiement :</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0014E6] focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              {referenceDocNumber && (
                <span className="text-xs text-slate-500">
                  Réf. document d’origine :{' '}
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {referenceDocNumber}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Client Section */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="font-display text-sm font-bold text-[#0014E6]">
            Informations client
          </h2>
          {clients.length > 0 && (
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-slate-400" />
              <select
                value={selectedClientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                aria-label="Choisir un client enregistré"
                className="rounded-lg border border-[#CBD5E1] bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0014E6] focus:outline-none"
              >
                <option value="">Sélectionner dans le carnet clients…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.commune ? `(${c.commune})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nom / Entreprise *
            </label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => {
                setClientName(e.target.value);
                if (selectedClientId) setSelectedClientId('');
              }}
              placeholder="Nom complet ou société"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Téléphone / WhatsApp
            </label>
            <input
              type="text"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="+243..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Commune (Kinshasa)
            </label>
            <select
              value={clientCommune}
              onChange={(e) => setClientCommune(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            >
              {KINSHASA_COMMUNES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Repère d’adresse
            </label>
            <input
              type="text"
              value={clientLandmark}
              onChange={(e) => setClientLandmark(e.target.value)}
              placeholder="Avenue, repère proche…"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none"
            />
          </div>
        </div>

        {!selectedClientId && clientName.trim() && (
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={saveClientToBook}
              onChange={(e) => setSaveClientToBook(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0014E6]"
            />
            Enregistrer automatiquement ce nouveau client dans le carnet local
          </label>
        )}
      </section>

      {/* Lines Table (strictly NO TAX / NO TVA) */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-sm font-bold text-[#0014E6]">
            Lignes du document ({currency})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {catalog.length > 0 && (
              <div className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                <select
                  defaultValue=""
                  onChange={(e) => {
                    addCatalogItem(e.target.value);
                    e.target.value = '';
                  }}
                  aria-label="Insérer depuis le catalogue"
                  className="rounded-lg border border-[#CBD5E1] bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0014E6] focus:outline-none"
                >
                  <option value="">+ Ajouter depuis le catalogue…</option>
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.designation} ({item.defaultPriceUsd} USD)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter une ligne
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="w-10 px-4 py-2.5">#</th>
                <th className="min-w-[260px] px-3 py-2.5">Désignation</th>
                <th className="w-28 px-3 py-2.5 text-right">Quantité</th>
                <th className="w-40 px-3 py-2.5 text-right">Prix unitaire ({currency})</th>
                <th className="w-40 px-3 py-2.5 text-right">Total ligne</th>
                <th className="w-12 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((line, index) => {
                const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                return (
                  <tr key={line.id} className="align-top">
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={line.designation}
                        onChange={(e) => updateLine(line.id, { designation: e.target.value })}
                        placeholder="Ex. : Billet d’avion Kinshasa – Istanbul (A/R)"
                        className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-slate-900 focus:border-[#0014E6] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.id, { quantity: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-right font-mono text-sm text-slate-900 tabular-nums focus:border-[#0014E6] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step={currency === 'CDF' ? '1' : '0.01'}
                        value={line.unitPrice}
                        onChange={(e) =>
                          updateLine(line.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-right font-mono text-sm text-slate-900 tabular-nums focus:border-[#0014E6] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatMoney(lineTotal, currency)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        disabled={lines.length <= 1}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label="Supprimer la ligne"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom: Notes + Totals Summary (Sous-total, Remise, NET À PAYER) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-7">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Notes ou conditions affichées sur le document
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#0014E6] focus:outline-none"
            />
          </div>

          <div className="rounded-lg border border-[#CBD5E1] bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">
              Arrêté en toutes lettres ({currency}) :
            </div>
            <div className="mt-0.5 font-display text-sm font-bold text-[#0014E6]">
              {amountWords}
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-[#CBD5E1] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Sous-total</span>
            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
              {formatMoney(totals.subtotal, currency)}
            </span>
          </div>

          {/* Remise éventuelle */}
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Remise éventuelle</span>
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                {([
                  { id: 'NONE', label: 'Aucune' },
                  { id: 'AMOUNT', label: currency },
                  { id: 'PERCENT', label: '%' },
                ] as { id: DiscountType; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDiscountType(opt.id);
                      if (opt.id === 'NONE') setDiscountValue(0);
                    }}
                    className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                      discountType === opt.id
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {discountType !== 'NONE' && (
              <div className="flex items-center justify-between gap-3">
                <input
                  type="number"
                  min={0}
                  max={discountType === 'PERCENT' ? 100 : undefined}
                  step="any"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value) || 0))}
                  className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-right font-mono text-sm tabular-nums focus:border-[#0014E6] focus:outline-none"
                />
                <span className="font-mono text-sm font-semibold text-[#B91C1C] tabular-nums">
                  −{formatMoney(totals.discountAmount, currency)}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-lg bg-[#0014E6] px-4 py-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold tracking-wide">NET À PAYER</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatMoney(totals.netTotal, currency)}
              </span>
            </div>
            <div className="mt-1 text-right font-mono text-xs text-[#FFD152] tabular-nums">
              ≈ {formatMoney(equivalentTotal, secondaryCurrency)}
            </div>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E6A800] px-4 py-2.5 text-xs font-bold text-[#0F172A] transition-colors hover:bg-[#C99100]"
          >
            <Eye className="h-4 w-4" />
            Enregistrer & ouvrir l’aperçu A4
          </button>
        </div>
      </section>
    </form>
  );
}
