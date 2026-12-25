import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '../constants/defaults';
import { CompanySettings, InvoiceDocument } from '../types';
import { buildQrPayload, formatMoney, formatRate } from '../utils/format';
import { amountToFrenchWords } from '../utils/numberToWordsFr';
import { EkMonogram } from './EkMonogram';

interface DocumentA4SheetProps {
  doc: InvoiceDocument;
  settings: CompanySettings;
}

export function DocumentA4Sheet({ doc, settings }: DocumentA4SheetProps) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const typeMeta = DOCUMENT_TYPE_META[doc.type];
  const statusMeta = DOCUMENT_STATUS_META[doc.status];
  const amountWords = amountToFrenchWords(doc.netTotal, doc.currency);

  useEffect(() => {
    let active = true;
    const payload = buildQrPayload(doc, settings);
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      color: {
        dark: '#0014E6',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });

    return () => {
      active = false;
    };
  }, [doc, settings]);

  return (
    <article className="a4-sheet mx-auto text-[#0F172A]">
      {/* Top institutional bar (Official BAMS Blue + Complementary Amber) */}
      <div className="h-[4mm] w-full bg-[#0014E6]" />
      <div className="h-[1.3mm] w-full bg-[#E6A800]" />

      {/* Discrete centered EK watermark */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <EkMonogram
          size={280}
          strokeColor="#0014E6"
          textColor="#0014E6"
          strokeWidth={1.1}
          className="opacity-[0.035]"
          title=""
        />
      </div>

      {/* Main sheet body */}
      <div className="relative z-10 flex flex-1 flex-col px-[14mm] pb-[12mm] pt-[10mm]">
        {/* Header */}
        <header className="flex items-start justify-between gap-6 border-b border-[#CBD5E1] pb-[6mm]">
          <div className="flex items-start gap-3.5">
            <img
              src="./assets/aistudio/LOGO_bams_cbceaf9a.png"
              alt="Logo ETS BAM SERVICES"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-full object-contain ring-1 ring-[#050AE0]/15"
            />
            <div className="space-y-0.5">
              <h1 className="font-display text-[17pt] font-extrabold leading-tight tracking-tight text-[#0014E6]">
                {settings.raisonSociale}
              </h1>
              <p className="text-[8.5pt] font-semibold tracking-wide text-[#9A6B00]">
                {settings.enseigne}
              </p>
              <p className="pt-1 text-[7.8pt] leading-snug text-slate-600">{settings.adresse}</p>
              <p className="text-[7.8pt] leading-snug text-slate-600">
                Tél / WhatsApp : <span className="font-medium text-slate-800">{settings.telephone}</span>
                {' · '}
                Compte bancaire :{' '}
                <span className="font-mono font-medium text-slate-800 tabular-nums">
                  {settings.compteBancaire}
                </span>
              </p>
              <p className="text-[7.6pt] text-slate-500">
                RCCM : <span className="font-mono text-slate-700">{settings.rccm}</span>
                {' · '}
                ID.NAT : <span className="font-mono text-slate-700">{settings.idNat}</span>
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="font-display text-[15pt] font-extrabold tracking-tight text-[#0014E6]">
              {typeMeta.titlePrint}
            </div>
            <div className="mt-1 font-mono text-[11pt] font-semibold text-[#9A6B00] tabular-nums">
              N° {doc.number}
            </div>
            <div className="mt-1.5 text-[8pt] text-slate-600 tabular-nums">
              {doc.kinshasaDateDisplay} à {doc.kinshasaTimeDisplay} (UTC+1)
            </div>
            <div className={`mt-1 text-[8pt] font-semibold ${statusMeta.textClass}`}>
              Statut : {statusMeta.label}
            </div>
          </div>
        </header>

        {/* Client & Reference strip */}
        <section className="mt-[6mm] grid grid-cols-12 gap-[5mm]">
          <div className="col-span-7 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-[4mm]">
            <div className="text-[7pt] font-bold tracking-wider text-slate-500">
              Destinataire / Client
            </div>
            <div className="mt-1 font-display text-[10.5pt] font-bold text-[#0014E6]">
              {doc.client.name || 'Client comptoir'}
            </div>
            <div className="mt-0.5 text-[8.2pt] text-slate-600">
              {[
                doc.client.commune ? `Commune de ${doc.client.commune}` : '',
                doc.client.landmark || '',
              ]
                .filter(Boolean)
                .join(' — ') || 'Kinshasa'}
            </div>
            {doc.client.phone && (
              <div className="mt-0.5 text-[8.2pt] text-slate-600">
                Tél / WhatsApp :{' '}
                <span className="font-mono font-medium text-slate-800">{doc.client.phone}</span>
              </div>
            )}
          </div>

          <div className="col-span-5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-[4mm]">
            <div className="text-[7pt] font-bold tracking-wider text-slate-500">
              Références
            </div>
            <div className="mt-1.5 space-y-1 text-[8.2pt] text-slate-700">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Devise</span>
                <span className="font-semibold text-[#0F172A]">
                  {doc.currency === 'USD' ? 'Dollar (USD)' : 'Franc congolais (CDF)'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Taux du jour</span>
                <span className="font-mono font-medium tabular-nums">
                  1 USD = {formatRate(doc.exchangeRate)} CDF
                </span>
              </div>
              {doc.type === 'RECU' && doc.paymentMethod && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Mode de paiement</span>
                  <span className="font-semibold text-[#0F172A]">{doc.paymentMethod}</span>
                </div>
              )}
              {doc.referenceDocNumber && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Réf. origine</span>
                  <span className="font-mono font-medium text-[#0F172A]">
                    {doc.referenceDocNumber}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Line items table (NO TAX / NO TVA) */}
        <section className="mt-[6mm]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#0014E6] text-[7.8pt] font-semibold tracking-wide text-white">
                <th className="w-[10mm] px-3 py-2.5">N°</th>
                <th className="px-3 py-2.5">Désignation</th>
                <th className="w-[18mm] px-3 py-2.5 text-right">Qté</th>
                <th className="w-[34mm] px-3 py-2.5 text-right">Prix unitaire</th>
                <th className="w-[36mm] px-3 py-2.5 text-right">Total ligne</th>
              </tr>
            </thead>
            <tbody>
              {doc.lines.map((line, idx) => (
                <tr
                  key={line.id}
                  className={`border-b border-[#E5E9F0] text-[8.6pt] ${
                    idx % 2 === 1 ? 'bg-[#FAFBFD]' : 'bg-white'
                  }`}
                >
                  <td className="px-3 py-2.5 font-mono text-[8pt] text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-800">
                    {line.designation || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                    {line.quantity}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                    {formatMoney(line.unitPrice, doc.currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                    {formatMoney(line.quantity * line.unitPrice, doc.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* QR Code + Totals */}
        <section className="mt-[6mm] flex items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            <div className="flex h-[28mm] w-[28mm] shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] bg-white p-1">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={`Code QR de vérification ${doc.number}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-[7pt] text-slate-400">QR…</div>
              )}
            </div>
            <div className="space-y-0.5 pt-0.5 text-[7.4pt] leading-snug text-slate-500">
              <div className="font-semibold text-[#0F172A]">Code de vérification local</div>
              <div className="font-mono text-slate-700">{doc.number}</div>
              <div>{doc.client.name || 'Client comptoir'}</div>
              <div className="font-mono font-medium text-slate-800 tabular-nums">
                {formatMoney(doc.netTotal, doc.currency)}
              </div>
              <div className="tabular-nums">
                {doc.kinshasaDateDisplay} · {doc.kinshasaTimeDisplay} (UTC+1)
              </div>
            </div>
          </div>

          <div className="w-[74mm] shrink-0 space-y-1.5">
            <div className="flex items-center justify-between px-2 py-1 text-[8.6pt]">
              <span className="text-slate-500">Sous-total</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                {formatMoney(doc.subtotal, doc.currency)}
              </span>
            </div>

            {doc.discountAmount > 0 && (
              <div className="flex items-center justify-between px-2 py-1 text-[8.6pt]">
                <span className="text-slate-500">
                  Remise {doc.discountType === 'PERCENT' ? `(${doc.discountValue}%)` : ''}
                </span>
                <span className="font-mono font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap">
                  −{formatMoney(doc.discountAmount, doc.currency)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between rounded-md bg-[#0014E6] px-3 py-2.5 text-white">
              <span className="font-display text-[9pt] font-bold tracking-wide">NET À PAYER</span>
              <span className="font-mono text-[11pt] font-bold tabular-nums whitespace-nowrap">
                {formatMoney(doc.netTotal, doc.currency)}
              </span>
            </div>
          </div>
        </section>

        {/* Net total in full French words */}
        <section className="mt-[6mm] rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3">
          <div className="text-[7.4pt] font-medium text-slate-500">
            Arrêté le présent document à la somme de :
          </div>
          <div className="mt-0.5 font-display text-[9.5pt] font-bold text-[#0014E6]">
            {amountWords}
          </div>
        </section>

        {/* Optional Notes */}
        {doc.notes && doc.notes.trim() && (
          <p className="mt-[4mm] text-[7.8pt] italic leading-relaxed text-slate-500">
            Note : {doc.notes.trim()}
          </p>
        )}

        {/* Push signatures and footer to bottom of A4 */}
        <div className="mt-auto pt-[12mm]">
          {/* Signatures */}
          <div className="grid grid-cols-2 gap-10 border-t border-[#CBD5E1] pt-[5mm] text-center">
            <div>
              <div className="text-[8.5pt] font-bold text-[#0F172A]">La Direction</div>
              <div className="text-[7.8pt] text-slate-500">{settings.directriceGenerale}</div>
              <div className="mx-auto mt-[16mm] w-48 border-b border-dashed border-slate-300" />
              <div className="mt-1 text-[7pt] text-slate-400">Signature & cachet</div>
            </div>
            <div>
              <div className="text-[8.5pt] font-bold text-[#0F172A]">
                {typeMeta.signatureRightLabel}
              </div>
              <div className="text-[7.8pt] text-slate-500">
                {doc.client.name || 'Nom & signature'}
              </div>
              <div className="mx-auto mt-[16mm] w-48 border-b border-dashed border-slate-300" />
              <div className="mt-1 text-[7pt] text-slate-400">Signature</div>
            </div>
          </div>

          {/* Official Footer with discrete circular EK monogram */}
          <footer className="mt-[7mm] flex items-center justify-between gap-4 border-t border-[#CBD5E1] pt-[3.5mm] text-[7pt] text-slate-500">
            <div className="leading-relaxed">
              <div>
                <span className="font-semibold text-slate-700">{settings.raisonSociale}</span>
                {' · '}RCCM : <span className="font-mono">{settings.rccm}</span>
                {' · '}ID.NAT : <span className="font-mono">{settings.idNat}</span>
                {' · '}Compte : <span className="font-mono">{settings.compteBancaire}</span>
              </div>
              <div>
                {settings.adresse} · Tél / WhatsApp : {settings.telephone}
              </div>
            </div>
            <div className="shrink-0">
              <EkMonogram
                size={24}
                strokeColor="#94A3B8"
                textColor="#64748B"
                strokeWidth={1.5}
              />
            </div>
          </footer>
        </div>
      </div>
    </article>
  );
}
