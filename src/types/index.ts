export type DocumentType = 'FACTURE' | 'PROFORMA' | 'DEVIS' | 'RECU';

export type DocumentStatus = 'PAYEE' | 'EN_ATTENTE' | 'ANNULEE';

export type Currency = 'USD' | 'CDF';

export type DiscountType = 'NONE' | 'AMOUNT' | 'PERCENT';

export type NavView =
  | 'dashboard'
  | 'editor'
  | 'history'
  | 'clients'
  | 'settings';

export type AdminRole = 'NONE' | 'TECH_ADMIN';

export interface InvoiceLine {
  id: string;
  designation: string;
  quantity: number;
  unitPrice: number;
}

export interface ClientSnapshot {
  id?: string;
  name: string;
  phone: string;
  commune: string;
  landmark: string;
}

export interface InvoiceDocument {
  id: string;
  number: string; // e.g., FAC-2026-001
  type: DocumentType;
  status: DocumentStatus;
  currency: Currency;
  exchangeRate: number; // 1 USD = X CDF at creation time
  client: ClientSnapshot;
  lines: InvoiceLine[];
  discountType: DiscountType;
  discountValue: number;
  subtotal: number;
  discountAmount: number;
  netTotal: number;
  paymentMethod?: string; // Useful for RECU (Espèces, Virement bancaire, Mobile Money, Carte)
  referenceDocNumber?: string; // When converted from Devis/Proforma/Facture
  notes: string;
  createdAtIso: string;
  kinshasaDateDisplay: string; // dd/MM/yyyy
  kinshasaTimeDisplay: string; // HH:mm
  updatedAtIso: string;
  isDemo?: boolean;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  commune: string;
  landmark: string;
  notes?: string;
  createdAtIso: string;
  isDemo?: boolean;
}

export interface CatalogItem {
  id: string;
  designation: string;
  defaultPriceUsd: number;
  category: 'Agence de voyage' | 'Boutique' | 'Services';
}

export interface CompanySettings {
  raisonSociale: string;
  enseigne: string;
  rccm: string;
  idNat: string;
  adresse: string;
  telephone: string;
  compteBancaire: string;
  directriceGenerale: string;
  defaultCurrency: Currency;
  tauxDuJour: number; // 1 USD = X CDF
  defaultNotes: string;
}

export interface AdminSecurityState {
  adminEmail: string;
  pinHash: string;
  pinSalt: string;
  isDefaultPin: boolean;
  failedAttempts: number;
  lockedUntilIso: string | null;
  lastUpdatedIso: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  actor: 'ADMIN_TECH' | 'OPERATIONNEL';
  details: string;
  timestampIso: string;
  kinshasaStamp: string;
}

export interface AppBackupPayload {
  appName: 'ETS BAMS SERVICES.EXE';
  schemaVersion: 1;
  exportedAtIso: string;
  exportedAtKinshasa: string;
  settings: CompanySettings;
  clients: Client[];
  catalog: CatalogItem[];
  documents: InvoiceDocument[];
  counters: Record<string, number>; // key: `${prefix}-${year}`
  auditLog?: AuditEntry[];
}
