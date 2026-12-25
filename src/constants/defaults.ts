import { CatalogItem, CompanySettings, DocumentStatus, DocumentType } from '../types';

export const APP_EXECUTABLE_NAME = 'ETS BAMS SERVICES.EXE';
export const TECH_ADMIN_EMAIL = 'ekongolo14@gmail.com';
export const DEFAULT_ADMIN_PIN = '2026';
export const MAX_ADMIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes
export const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  raisonSociale: 'ETS BAM SERVICES',
  enseigne: 'Ets. BAMS BOUTIQUE, AGENCE DE VOYAGE',
  rccm: 'CD/KNG/RCCM/18-A-03633',
  idNat: '01-93-N38265S',
  adresse: '296, Av. Lac Moero, Q/Pakadjuma, C/Lingwala, Kinshasa',
  telephone: '+243979736800',
  compteBancaire: '066200198595820',
  directriceGenerale: 'Madame EFUTO FUNGULA Louise',
  defaultCurrency: 'USD',
  tauxDuJour: 2850,
  defaultNotes: 'Merci pour votre confiance. Aucun article vendu ou billet émis n’est repris sans accord préalable de la Direction.',
};

export const KINSHASA_COMMUNES: string[] = [
  'Bandalungwa',
  'Barumbu',
  'Bumbu',
  'Gombe',
  'Kalamu',
  'Kasa-Vubu',
  'Kimbanseke',
  'Kinshasa',
  'Kintambo',
  'Kisenso',
  'Lemba',
  'Limete',
  'Lingwala',
  'Makala',
  'Maluku',
  'Masina',
  'Matete',
  'Mont-Ngafula',
  'Ndjili',
  'Ngaba',
  'Ngaliema',
  'Ngiri-Ngiri',
  'Nsele',
  'Selembao',
];

export const PAYMENT_METHODS: string[] = [
  'Espèces',
  'Virement bancaire',
  'M-Pesa',
  'Orange Money',
  'Airtel Money',
  'Afrimoney',
  'Carte bancaire',
];

export const DOCUMENT_TYPE_META: Record<
  DocumentType,
  {
    prefix: string;
    label: string;
    shortLabel: string;
    titlePrint: string;
    defaultStatus: DocumentStatus;
    signatureRightLabel: string;
  }
> = {
  FACTURE: {
    prefix: 'FAC',
    label: 'Facture définitive',
    shortLabel: 'Facture',
    titlePrint: 'FACTURE',
    defaultStatus: 'EN_ATTENTE',
    signatureRightLabel: 'Pour acquit / Le Client',
  },
  PROFORMA: {
    prefix: 'PRO',
    label: 'Facture proforma',
    shortLabel: 'Proforma',
    titlePrint: 'FACTURE PROFORMA',
    defaultStatus: 'EN_ATTENTE',
    signatureRightLabel: 'Bon pour accord / Le Client',
  },
  DEVIS: {
    prefix: 'DEV',
    label: 'Devis',
    shortLabel: 'Devis',
    titlePrint: 'DEVIS',
    defaultStatus: 'EN_ATTENTE',
    signatureRightLabel: 'Bon pour accord / Le Client',
  },
  RECU: {
    prefix: 'REC',
    label: 'Reçu de paiement',
    shortLabel: 'Reçu',
    titlePrint: 'REÇU DE PAIEMENT',
    defaultStatus: 'PAYEE',
    signatureRightLabel: 'Pour acquit / Le Client',
  },
};

export const DOCUMENT_STATUS_META: Record<
  DocumentStatus,
  {
    label: string;
    textClass: string;
    dotClass: string;
  }
> = {
  PAYEE: {
    label: 'Payée',
    textClass: 'text-[#9A6B00]',
    dotClass: 'bg-[#E6A800]',
  },
  EN_ATTENTE: {
    label: 'En attente',
    textClass: 'text-[#0014E6]',
    dotClass: 'bg-[#0014E6]',
  },
  ANNULEE: {
    label: 'Annulée',
    textClass: 'text-[#B91C1C]',
    dotClass: 'bg-[#B91C1C]',
  },
};

export const DEFAULT_CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'cat-billet-int',
    designation: 'Billet d’avion international (Aller-Retour)',
    defaultPriceUsd: 950,
    category: 'Agence de voyage',
  },
  {
    id: 'cat-billet-dom',
    designation: 'Billet d’avion domestique (Aller simple)',
    defaultPriceUsd: 240,
    category: 'Agence de voyage',
  },
  {
    id: 'cat-visa',
    designation: 'Assistance & frais de dossier Visa',
    defaultPriceUsd: 180,
    category: 'Agence de voyage',
  },
  {
    id: 'cat-hotel',
    designation: 'Réservation hôtel (par nuitée)',
    defaultPriceUsd: 120,
    category: 'Agence de voyage',
  },
  {
    id: 'cat-assurance-voyage',
    designation: 'Assurance voyage internationale',
    defaultPriceUsd: 45,
    category: 'Agence de voyage',
  },
  {
    id: 'cat-article-boutique',
    designation: 'Article boutique ETS BAM SERVICES',
    defaultPriceUsd: 65,
    category: 'Boutique',
  },
];
