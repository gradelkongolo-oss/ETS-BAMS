import { CompanySettings, Currency, DiscountType, InvoiceDocument, InvoiceLine } from '../types';
import { DOCUMENT_TYPE_META } from '../constants/defaults';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function roundMoney(value: number, currency: Currency): number {
  if (!Number.isFinite(value)) return 0;
  if (currency === 'CDF') {
    return Math.round(value);
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currency: Currency, showCode = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = currency === 'CDF' ? 0 : 2;
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(safe)
    .replace(/\u202f/g, ' ')
    .replace(/\u00a0/g, ' ');

  if (!showCode) return formatted;
  return currency === 'USD' ? `${formatted} USD` : `${formatted} CDF`;
}

export function formatRate(rate: number): string {
  const safe = Number.isFinite(rate) ? rate : 0;
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
  })
    .format(safe)
    .replace(/\u202f/g, ' ')
    .replace(/\u00a0/g, ' ');
}

export function calculateDocumentTotals(
  lines: InvoiceLine[],
  discountType: DiscountType,
  discountValue: number,
  currency: Currency
): { subtotal: number; discountAmount: number; netTotal: number } {
  const rawSubtotal = lines.reduce((sum, line) => {
    const qty = Number.isFinite(line.quantity) ? Math.max(0, line.quantity) : 0;
    const price = Number.isFinite(line.unitPrice) ? Math.max(0, line.unitPrice) : 0;
    return sum + qty * price;
  }, 0);

  const subtotal = roundMoney(rawSubtotal, currency);

  let rawDiscount = 0;
  const safeDiscountValue = Number.isFinite(discountValue) ? Math.max(0, discountValue) : 0;

  if (discountType === 'PERCENT') {
    const pct = Math.min(100, safeDiscountValue);
    rawDiscount = subtotal * (pct / 100);
  } else if (discountType === 'AMOUNT') {
    rawDiscount = Math.min(subtotal, safeDiscountValue);
  }

  const discountAmount = roundMoney(rawDiscount, currency);
  const netTotal = roundMoney(Math.max(0, subtotal - discountAmount), currency);

  return { subtotal, discountAmount, netTotal };
}

export function formatDocumentNumber(prefix: string, year: number, sequence: number): string {
  return `${prefix}-${year}-${String(sequence).padStart(3, '0')}`;
}

export function convertAmount(
  amount: number,
  from: Currency,
  to: Currency,
  exchangeRate: number
): number {
  if (from === to) return roundMoney(amount, to);
  const rate = exchangeRate > 0 ? exchangeRate : 1;
  if (from === 'USD' && to === 'CDF') {
    return roundMoney(amount * rate, 'CDF');
  }
  return roundMoney(amount / rate, 'USD');
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) return `243${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppMessage(doc: InvoiceDocument, settings: CompanySettings): string {
  const meta = DOCUMENT_TYPE_META[doc.type];
  const statusLabel =
    doc.status === 'PAYEE' ? 'Payée' : doc.status === 'ANNULEE' ? 'Annulée' : 'En attente';

  const linesPreview = doc.lines
    .slice(0, 6)
    .map(
      (l) =>
        `• ${l.designation} (${l.quantity} x ${formatMoney(l.unitPrice, doc.currency)}) = ${formatMoney(
          l.quantity * l.unitPrice,
          doc.currency
        )}`
    )
    .join('\n');

  const extraCount = doc.lines.length > 6 ? `\n… (+${doc.lines.length - 6} autre(s) ligne(s))` : '';
  const discountLine =
    doc.discountAmount > 0
      ? `\nRemise : -${formatMoney(doc.discountAmount, doc.currency)}`
      : '';

  return [
    `*${settings.raisonSociale}*`,
    `${settings.enseigne}`,
    `———————————————`,
    `*${meta.label.toUpperCase()} N° ${doc.number}*`,
    `Date : ${doc.kinshasaDateDisplay} à ${doc.kinshasaTimeDisplay} (Kinshasa)`,
    `Statut : ${statusLabel}`,
    `Client : ${doc.client.name || 'Client comptoir'}`,
    doc.client.commune ? `Adresse : C/${doc.client.commune}${doc.client.landmark ? ` — ${doc.client.landmark}` : ''}` : '',
    `———————————————`,
    linesPreview + extraCount,
    `———————————————`,
    `Sous-total : ${formatMoney(doc.subtotal, doc.currency)}${discountLine}`,
    `*NET À PAYER : ${formatMoney(doc.netTotal, doc.currency)}*`,
    `———————————————`,
    `Compte bancaire : ${settings.compteBancaire}`,
    `RCCM : ${settings.rccm}`,
    `Tél / WhatsApp : ${settings.telephone}`,
    `Direction : ${settings.directriceGenerale}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppUrl(doc: InvoiceDocument, settings: CompanySettings): string {
  const targetPhone = normalizePhoneForWhatsApp(doc.client.phone || '');
  const message = encodeURIComponent(buildWhatsAppMessage(doc, settings));
  return targetPhone ? `https://wa.me/${targetPhone}?text=${message}` : `https://wa.me/?text=${message}`;
}

export function buildQrPayload(doc: InvoiceDocument, settings: CompanySettings): string {
  const meta = DOCUMENT_TYPE_META[doc.type];
  return [
    `ETS:${settings.raisonSociale}`,
    `RCCM:${settings.rccm}`,
    `DOC:${meta.shortLabel} ${doc.number}`,
    `CLIENT:${doc.client.name || 'Client comptoir'}`,
    `TOTAL:${formatMoney(doc.netTotal, doc.currency)}`,
    `DATE:${doc.kinshasaDateDisplay} ${doc.kinshasaTimeDisplay} UTC+1`,
    `STATUT:${doc.status}`,
  ].join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
