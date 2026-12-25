import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { DOCUMENT_STATUS_META, DOCUMENT_TYPE_META } from '../constants/defaults';
import { CompanySettings, InvoiceDocument } from '../types';
import { buildQrPayload, formatMoney, formatRate } from './format';
import { amountToFrenchWords } from './numberToWordsFr';

const BAMS_BLUE: [number, number, number] = [0, 20, 230]; // #0014E6
const NAVY: [number, number, number] = [15, 23, 42]; // #0F172A
const GOLD: [number, number, number] = [230, 168, 0]; // #E6A800
const AMBER_DARK: [number, number, number] = [154, 107, 0]; // #9A6B00 (readable on white)
const SLATE_TEXT: [number, number, number] = [15, 23, 42]; // #0F172A
const MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [203, 213, 225]; // #CBD5E1
const LIGHT_BG: [number, number, number] = [248, 250, 252]; // #F8FAFC

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo load failed'));
      img.src = './assets/aistudio/LOGO_bams_cbceaf9a.png';
    });
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 256, 256);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function drawEkCirclePdf(
  doc: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  strokeColor: [number, number, number],
  textColor: [number, number, number],
  lineWidth = 0.4,
  fontSize = 8
) {
  doc.setDrawColor(strokeColor[0], strokeColor[1], strokeColor[2]);
  doc.setLineWidth(lineWidth);
  doc.circle(cx, cy, radius, 'S');
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(fontSize);
  doc.text('EK', cx, cy + fontSize * 0.125, { align: 'center', baseline: 'middle' });
}

export async function generateDocumentPdf(
  invoice: InvoiceDocument,
  settings: CompanySettings
): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const typeMeta = DOCUMENT_TYPE_META[invoice.type];
  const statusMeta = DOCUMENT_STATUS_META[invoice.status];

  const logoDataUrl = await loadLogoDataUrl();

  // Subtle centered EK watermark (very soft light gray so text remains razor-sharp)
  drawEkCirclePdf(pdf, pageWidth / 2, pageHeight / 2 + 6, 36, [242, 244, 249], [242, 244, 249], 1.2, 42);

  // Top accent bar (Official BAMS Blue + Complementary Amber)
  pdf.setFillColor(BAMS_BLUE[0], BAMS_BLUE[1], BAMS_BLUE[2]);
  pdf.rect(0, 0, pageWidth, 4, 'F');
  pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  pdf.rect(0, 4, pageWidth, 1.3, 'F');

  let y = 16;

  // Company Identity (left side) with official circular BAMS logo
  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, 'PNG', margin, y - 1, 14, 14);
  } else {
    pdf.setFillColor(BAMS_BLUE[0], BAMS_BLUE[1], BAMS_BLUE[2]);
    pdf.circle(margin + 7, y + 6, 6.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text('B', margin + 7, y + 6.5, { align: 'center', baseline: 'middle' });
  }

  const infoX = margin + 17.5;
  pdf.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(settings.raisonSociale, infoX, y + 4);

  pdf.setTextColor(AMBER_DARK[0], AMBER_DARK[1], AMBER_DARK[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text(settings.enseigne, infoX, y + 9);

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  const compLines = [
    settings.adresse,
    `Tél / WhatsApp : ${settings.telephone}  ·  Compte bancaire : ${settings.compteBancaire}`,
    `RCCM : ${settings.rccm}  ·  ID.NAT : ${settings.idNat}`,
  ];
  let ly = y + 14.5;
  for (const line of compLines) {
    pdf.text(line, infoX, ly);
    ly += 3.8;
  }

  // Document title & number (right side)
  pdf.setTextColor(BAMS_BLUE[0], BAMS_BLUE[1], BAMS_BLUE[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(typeMeta.titlePrint, pageWidth - margin, y + 4, { align: 'right' });

  pdf.setTextColor(AMBER_DARK[0], AMBER_DARK[1], AMBER_DARK[2]);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(11);
  pdf.text(`N° ${invoice.number}`, pageWidth - margin, y + 10, { align: 'right' });

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text(
    `${invoice.kinshasaDateDisplay} à ${invoice.kinshasaTimeDisplay} (UTC+1)`,
    pageWidth - margin,
    y + 15.2,
    { align: 'right' }
  );

  // Status text right-aligned
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  const statusColor: [number, number, number] =
    invoice.status === 'PAYEE'
      ? [21, 128, 61]
      : invoice.status === 'ANNULEE'
        ? [185, 28, 28]
        : [180, 83, 9];
  pdf.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
  pdf.text(`Statut : ${statusMeta.label}`, pageWidth - margin, y + 19.8, { align: 'right' });

  y = 43;

  // Hairline divider
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Client & Meta boxes side by side
  const leftBoxW = 104;
  const rightBoxW = contentWidth - leftBoxW - 6;

  pdf.setFillColor(LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]);
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(margin, y, leftBoxW, 25, 1.5, 1.5, 'FD');
  pdf.roundedRect(margin + leftBoxW + 6, y, rightBoxW, 25, 1.5, 1.5, 'FD');

  // Client details
  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.text('DESTINATAIRE / CLIENT', margin + 4, y + 5.2);

  pdf.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(invoice.client.name || 'Client comptoir', margin + 4, y + 11, {
    maxWidth: leftBoxW - 8,
  });

  pdf.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  const clientAddr = [
    invoice.client.commune ? `C/${invoice.client.commune}` : '',
    invoice.client.landmark || '',
    'Kinshasa',
  ]
    .filter(Boolean)
    .join(', ');
  pdf.text(clientAddr, margin + 4, y + 16.5, { maxWidth: leftBoxW - 8 });
  if (invoice.client.phone) {
    pdf.text(`Tél / WhatsApp : ${invoice.client.phone}`, margin + 4, y + 21.3);
  }

  // Right meta details
  const rx = margin + leftBoxW + 10;
  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.text('RÉFÉRENCES DU DOCUMENT', rx, y + 5.2);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  pdf.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
  pdf.text(`Devise : ${invoice.currency === 'USD' ? 'Dollar américain (USD)' : 'Franc congolais (CDF)'}`, rx, y + 11);
  pdf.text(`Taux du jour : 1 USD = ${formatRate(invoice.exchangeRate)} CDF`, rx, y + 16);
  if (invoice.paymentMethod && invoice.type === 'RECU') {
    pdf.text(`Mode : ${invoice.paymentMethod}`, rx, y + 21);
  } else if (invoice.referenceDocNumber) {
    pdf.text(`Réf. origine : ${invoice.referenceDocNumber}`, rx, y + 21);
  } else {
    pdf.text(`Fuseau : Africa/Kinshasa (UTC+1)`, rx, y + 21);
  }

  y += 33;

  // Table header
  const colNoX = margin;
  const colDescX = margin + 10;
  const colQtyX = margin + 106;
  const colUnitX = margin + 144;
  const colTotX = pageWidth - margin - 3;

  pdf.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.rect(margin, y, contentWidth, 8.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.text('N°', colNoX + 3, y + 5.5);
  pdf.text('DÉSIGNATION', colDescX, y + 5.5);
  pdf.text('QTÉ', colQtyX + 12, y + 5.5, { align: 'right' });
  pdf.text('PRIX UNITAIRE', colUnitX, y + 5.5, { align: 'right' });
  pdf.text('TOTAL LIGNE', colTotX, y + 5.5, { align: 'right' });

  y += 8.5;

  // Table rows
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const lineWidthMax = 93;

  invoice.lines.forEach((line, index) => {
    const descLines = pdf.splitTextToSize(line.designation || '—', lineWidthMax) as string[];
    const rowH = Math.max(8.5, descLines.length * 4.4 + 4);

    // Subtle overflow protection onto next page if ever >15 lines
    if (y + rowH > pageHeight - 95) {
      pdf.addPage();
      y = 18;
      pdf.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
      pdf.rect(margin, y, contentWidth, 8.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.8);
      pdf.text('N°', colNoX + 3, y + 5.5);
      pdf.text('DÉSIGNATION', colDescX, y + 5.5);
      pdf.text('QTÉ', colQtyX + 12, y + 5.5, { align: 'right' });
      pdf.text('PRIX UNITAIRE', colUnitX, y + 5.5, { align: 'right' });
      pdf.text('TOTAL LIGNE', colTotX, y + 5.5, { align: 'right' });
      y += 8.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
    }

    if (index % 2 === 1) {
      pdf.setFillColor(250, 251, 253);
      pdf.rect(margin, y, contentWidth, rowH, 'F');
    }

    pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    pdf.text(String(index + 1), colNoX + 3, y + 5.5);

    pdf.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
    pdf.text(descLines, colDescX, y + 5.5);

    pdf.setFont('courier', 'normal');
    pdf.text(String(line.quantity), colQtyX + 12, y + 5.5, { align: 'right' });
    pdf.text(formatMoney(line.unitPrice, invoice.currency), colUnitX, y + 5.5, { align: 'right' });
    pdf.setFont('courier', 'bold');
    pdf.text(formatMoney(line.quantity * line.unitPrice, invoice.currency), colTotX, y + 5.5, {
      align: 'right',
    });
    pdf.setFont('helvetica', 'normal');

    pdf.setDrawColor(232, 236, 241);
    pdf.setLineWidth(0.2);
    pdf.line(margin, y + rowH, pageWidth - margin, y + rowH);
    y += rowH;
  });

  y += 6;

  // Totals block (right side) & QR code (left side)
  const totalsX = pageWidth - margin - 78;
  const totalsW = 78;

  // Generate QR code locally as data URL
  const qrPayload = buildQrPayload(invoice, settings);
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 240,
    margin: 1,
    color: {
      dark: '#112236',
      light: '#FFFFFF',
    },
  });

  // Left: QR block
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(margin, y, 30, 30, 1.5, 1.5, 'S');
  pdf.addImage(qrDataUrl, 'PNG', margin + 1.5, y + 1.5, 27, 27);

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.2);
  pdf.text('VÉRIFICATION LOCALE', margin + 34, y + 5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.4);
  pdf.text(`Doc : ${invoice.number}`, margin + 34, y + 10);
  pdf.text(`Client : ${invoice.client.name || 'Client comptoir'}`, margin + 34, y + 14.2, {
    maxWidth: 62,
  });
  pdf.text(`Montant : ${formatMoney(invoice.netTotal, invoice.currency)}`, margin + 34, y + 19.5);
  pdf.text(`Kinshasa : ${invoice.kinshasaDateDisplay} ${invoice.kinshasaTimeDisplay}`, margin + 34, y + 23.7);

  // Right: Subtotal, Discount, NET A PAYER (no tax / no TVA!)
  let ty = y + 4;
  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text('Sous-total', totalsX, ty);
  pdf.setTextColor(SLATE_TEXT[0], SLATE_TEXT[1], SLATE_TEXT[2]);
  pdf.setFont('courier', 'bold');
  pdf.text(formatMoney(invoice.subtotal, invoice.currency), pageWidth - margin, ty, {
    align: 'right',
  });
  ty += 6.5;

  if (invoice.discountAmount > 0) {
    pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    pdf.setFont('helvetica', 'normal');
    const remLabel =
      invoice.discountType === 'PERCENT' ? `Remise (${invoice.discountValue}%)` : 'Remise';
    pdf.text(remLabel, totalsX, ty);
    pdf.setTextColor(185, 28, 28);
    pdf.setFont('courier', 'bold');
    pdf.text(`-${formatMoney(invoice.discountAmount, invoice.currency)}`, pageWidth - margin, ty, {
      align: 'right',
    });
    ty += 6.5;
  }

  pdf.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.roundedRect(totalsX - 3, ty - 1, totalsW + 3, 12, 1.5, 1.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text('NET À PAYER', totalsX + 1, ty + 6.5);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(11);
  pdf.text(formatMoney(invoice.netTotal, invoice.currency), pageWidth - margin - 2, ty + 6.5, {
    align: 'right',
  });

  y = Math.max(y + 36, ty + 18);

  // Amount in full French words
  const wordsText = amountToFrenchWords(invoice.netTotal, invoice.currency);
  const wordLines = pdf.splitTextToSize(wordsText, contentWidth - 10) as string[];
  const wordBoxH = Math.max(13, wordLines.length * 4.5 + 8);

  pdf.setFillColor(LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]);
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(margin, y, contentWidth, wordBoxH, 1.5, 1.5, 'FD');

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  pdf.text('Arrêté le présent document à la somme de :', margin + 4, y + 5.2);

  pdf.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text(wordLines, margin + 4, y + 10.2);

  y += wordBoxH + 6;

  // Optional notes
  if (invoice.notes && invoice.notes.trim()) {
    pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(7.8);
    const noteLines = pdf.splitTextToSize(`Note : ${invoice.notes.trim()}`, contentWidth) as string[];
    pdf.text(noteLines, margin, y);
  }

  // Signature zones fixed near bottom
  const sigY = pageHeight - 54;
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.25);
  pdf.line(margin, sigY - 5, pageWidth - margin, sigY - 5);

  pdf.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('La Direction', margin + 35, sigY, { align: 'center' });
  pdf.text(typeMeta.signatureRightLabel, pageWidth - margin - 35, sigY, { align: 'center' });

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.text(settings.directriceGenerale, margin + 35, sigY + 4.5, { align: 'center' });
  pdf.text(invoice.client.name || 'Nom & signature', pageWidth - margin - 35, sigY + 4.5, {
    align: 'center',
  });

  pdf.setDrawColor(195, 203, 214);
  pdf.setLineDashPattern([1, 1], 0);
  pdf.line(margin + 10, sigY + 23, margin + 60, sigY + 23);
  pdf.line(pageWidth - margin - 60, sigY + 23, pageWidth - margin - 10, sigY + 23);
  pdf.setLineDashPattern([], 0);

  // Official Footer with discrete circular EK monogram
  const footY = pageHeight - 13;
  pdf.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  pdf.setLineWidth(0.25);
  pdf.line(margin, footY - 6, pageWidth - margin, footY - 6);

  pdf.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  pdf.text(
    `${settings.raisonSociale} · RCCM : ${settings.rccm} · ID.NAT : ${settings.idNat} · Compte : ${settings.compteBancaire}`,
    margin,
    footY
  );
  pdf.text(
    `${settings.adresse} · Tél/WhatsApp : ${settings.telephone}`,
    margin,
    footY + 3.8
  );

  // Discrete EK circular seal bottom right
  drawEkCirclePdf(pdf, pageWidth - margin - 4.5, footY + 1.2, 4.2, [148, 163, 184], [100, 116, 139], 0.35, 6.2);

  const safeName = invoice.number.replace(/[^A-Za-z0-9-_]/g, '_');
  pdf.save(`${safeName}_ETS_BAM_SERVICES.pdf`);
}
