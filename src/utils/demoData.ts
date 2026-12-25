import { Client, InvoiceDocument } from '../types';
import { calculateDocumentTotals, formatDocumentNumber } from './format';
import { getKinshasaDateParts, getKinshasaYear } from './kinshasaTime';

export function buildDemoSeedData(exchangeRate: number): {
  clients: Client[];
  documents: InvoiceDocument[];
  counters: Record<string, number>;
} {
  const now = new Date();
  const year = getKinshasaYear(now);
  const kin = getKinshasaDateParts(now);

  const clients: Client[] = [
    {
      id: 'demo-cli-1',
      name: 'SARL Horizon Congo',
      phone: '+243812345678',
      commune: 'Gombe',
      landmark: 'Av. de la Justice, Immeuble Le Royal',
      notes: 'Entreprise partenaire — voyages d’affaires',
      createdAtIso: now.toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-cli-2',
      name: 'Madame Mireille Kabila',
      phone: '+243998765432',
      commune: 'Lingwala',
      landmark: 'Près du Croisement Huileries / Lac Moero',
      notes: 'Cliente fidèle Boutique & Billetterie',
      createdAtIso: now.toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-cli-3',
      name: 'M. Patrick Tshisekedi',
      phone: '+243851112233',
      commune: 'Limete',
      landmark: '7e Rue Résidentiel',
      createdAtIso: now.toISOString(),
      isDemo: true,
    },
  ];

  const lines1 = [
    { id: 'dl-1', designation: 'Billet d’avion Kinshasa – Dubaï (Aller-Retour)', quantity: 2, unitPrice: 920 },
    { id: 'dl-2', designation: 'Assistance & frais de dossier Visa Émirats', quantity: 2, unitPrice: 165 },
  ];
  const t1 = calculateDocumentTotals(lines1, 'AMOUNT', 50, 'USD');

  const lines2 = [
    { id: 'dl-3', designation: 'Billet d’avion Kinshasa – Lubumbashi (Aller simple)', quantity: 1, unitPrice: 245 },
    { id: 'dl-4', designation: 'Assurance voyage régionale', quantity: 1, unitPrice: 35 },
  ];
  const t2 = calculateDocumentTotals(lines2, 'NONE', 0, 'USD');

  const lines3 = [
    { id: 'dl-5', designation: 'Ensemble prêt-à-porter collection BAMS Boutique', quantity: 2, unitPrice: 185000 },
    { id: 'dl-6', designation: 'Sac cuir premium de voyage', quantity: 1, unitPrice: 210000 },
  ];
  const t3 = calculateDocumentTotals(lines3, 'PERCENT', 5, 'CDF');

  const lines4 = [
    { id: 'dl-7', designation: 'Réservation hôtel 4 étoiles à Kinshasa (3 nuitées)', quantity: 3, unitPrice: 135 },
    { id: 'dl-8', designation: 'Transfert aéroport N’Djili – Gombe', quantity: 1, unitPrice: 40 },
  ];
  const t4 = calculateDocumentTotals(lines4, 'NONE', 0, 'USD');

  const documents: InvoiceDocument[] = [
    {
      id: 'demo-doc-1',
      number: formatDocumentNumber('FAC', year, 1),
      type: 'FACTURE',
      status: 'PAYEE',
      currency: 'USD',
      exchangeRate,
      client: {
        id: clients[0].id,
        name: clients[0].name,
        phone: clients[0].phone,
        commune: clients[0].commune,
        landmark: clients[0].landmark,
      },
      lines: lines1,
      discountType: 'AMOUNT',
      discountValue: 50,
      subtotal: t1.subtotal,
      discountAmount: t1.discountAmount,
      netTotal: t1.netTotal,
      notes: 'Émission effectuée sous réserve des conditions tarifaires de la compagnie aérienne.',
      createdAtIso: new Date(now.getTime() - 1000 * 60 * 60 * 2).toISOString(),
      kinshasaDateDisplay: kin.dateDisplay,
      kinshasaTimeDisplay: kin.timeDisplay,
      updatedAtIso: now.toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-doc-2',
      number: formatDocumentNumber('REC', year, 1),
      type: 'RECU',
      status: 'PAYEE',
      currency: 'USD',
      exchangeRate,
      client: {
        id: clients[1].id,
        name: clients[1].name,
        phone: clients[1].phone,
        commune: clients[1].commune,
        landmark: clients[1].landmark,
      },
      lines: lines2,
      discountType: 'NONE',
      discountValue: 0,
      subtotal: t2.subtotal,
      discountAmount: t2.discountAmount,
      netTotal: t2.netTotal,
      paymentMethod: 'Espèces',
      referenceDocNumber: formatDocumentNumber('FAC', year, 1),
      notes: 'Paiement reçu intégralement au guichet principal ETS BAM SERVICES.',
      createdAtIso: new Date(now.getTime() - 1000 * 60 * 45).toISOString(),
      kinshasaDateDisplay: kin.dateDisplay,
      kinshasaTimeDisplay: kin.timeDisplay,
      updatedAtIso: now.toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-doc-3',
      number: formatDocumentNumber('PRO', year, 1),
      type: 'PROFORMA',
      status: 'EN_ATTENTE',
      currency: 'CDF',
      exchangeRate,
      client: {
        id: clients[1].id,
        name: clients[1].name,
        phone: clients[1].phone,
        commune: clients[1].commune,
        landmark: clients[1].landmark,
      },
      lines: lines3,
      discountType: 'PERCENT',
      discountValue: 5,
      subtotal: t3.subtotal,
      discountAmount: t3.discountAmount,
      netTotal: t3.netTotal,
      notes: 'Offre valable 7 jours ouvrables à compter de la date d’émission.',
      createdAtIso: new Date(now.getTime() - 1000 * 60 * 20).toISOString(),
      kinshasaDateDisplay: kin.dateDisplay,
      kinshasaTimeDisplay: kin.timeDisplay,
      updatedAtIso: now.toISOString(),
      isDemo: true,
    },
    {
      id: 'demo-doc-4',
      number: formatDocumentNumber('DEV', year, 1),
      type: 'DEVIS',
      status: 'EN_ATTENTE',
      currency: 'USD',
      exchangeRate,
      client: {
        id: clients[2].id,
        name: clients[2].name,
        phone: clients[2].phone,
        commune: clients[2].commune,
        landmark: clients[2].landmark,
      },
      lines: lines4,
      discountType: 'NONE',
      discountValue: 0,
      subtotal: t4.subtotal,
      discountAmount: t4.discountAmount,
      netTotal: t4.netTotal,
      notes: 'Devis estimatif sans engagement avant confirmation des dates de séjour.',
      createdAtIso: new Date(now.getTime() - 1000 * 60 * 10).toISOString(),
      kinshasaDateDisplay: kin.dateDisplay,
      kinshasaTimeDisplay: kin.timeDisplay,
      updatedAtIso: now.toISOString(),
      isDemo: true,
    },
  ];

  const counters: Record<string, number> = {
    [`FAC-${year}`]: 1,
    [`REC-${year}`]: 1,
    [`PRO-${year}`]: 1,
    [`DEV-${year}`]: 1,
  };

  return { clients, documents, counters };
}
