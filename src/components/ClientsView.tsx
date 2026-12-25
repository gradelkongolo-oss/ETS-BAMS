import { FormEvent, useMemo, useState } from 'react';
import {
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { KINSHASA_COMMUNES } from '../constants/defaults';
import { Client, InvoiceDocument } from '../types';
import { createId, normalizePhoneForWhatsApp } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface ClientsViewProps {
  clients: Client[];
  documents: InvoiceDocument[];
  onSaveClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  onCreateInvoiceForClient: (client: Client) => void;
}

export function ClientsView({
  clients,
  documents,
  onSaveClient,
  onDeleteClient,
  onCreateInvoiceForClient,
}: ClientsViewProps) {
  const [query, setQuery] = useState('');
  const [communeFilter, setCommuneFilter] = useState('');
  const [editing, setEditing] = useState<Client | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [commune, setCommune] = useState('Lingwala');
  const [landmark, setLandmark] = useState('');
  const [notes, setNotes] = useState('');

  const openNewForm = () => {
    setEditing(null);
    setName('');
    setPhone('+243');
    setCommune('Lingwala');
    setLandmark('');
    setNotes('');
    setFormOpen(true);
  };

  const openEditForm = (client: Client) => {
    setEditing(client);
    setName(client.name);
    setPhone(client.phone);
    setCommune(client.commune || 'Lingwala');
    setLandmark(client.landmark);
    setNotes(client.notes || '');
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const saved: Client = {
      id: editing?.id ?? createId('cli'),
      name: name.trim(),
      phone: phone.trim(),
      commune: commune.trim(),
      landmark: landmark.trim(),
      notes: notes.trim(),
      createdAtIso: editing?.createdAtIso ?? new Date().toISOString(),
    };
    onSaveClient(saved);
    setFormOpen(false);
  };

  const docCountByClient = useMemo(() => {
    const map = new Map<string, number>();
    for (const doc of documents) {
      if (doc.client.id) {
        map.set(doc.client.id, (map.get(doc.client.id) ?? 0) + 1);
      } else if (doc.client.name) {
        const key = `name::${doc.client.name.toLowerCase()}`;
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (communeFilter && c.commune !== communeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.commune.toLowerCase().includes(q) ||
        c.landmark.toLowerCase().includes(q)
      );
    });
  }, [clients, query, communeFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#CBD5E1] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0014E6]">
            Carnet clients
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Répertoire local des clients et entreprises à Kinshasa ({clients.length} enregistré{clients.length > 1 ? 's' : ''})
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0014E6] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0010B8] whitespace-nowrap"
        >
          <UserPlus className="h-4 w-4" />
          Nouveau client
        </button>
      </section>

      {/* Search & Commune filter */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, téléphone, commune ou repère…"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/10"
          />
        </div>

        <select
          value={communeFilter}
          onChange={(e) => setCommuneFilter(e.target.value)}
          aria-label="Filtrer par commune"
          className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#0014E6] focus:outline-none"
        >
          <option value="">Toutes les communes</option>
          {KINSHASA_COMMUNES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </section>

      {/* Client list table */}
      <section className="rounded-xl border border-[#CBD5E1] bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <UserPlus className="h-8 w-8 text-slate-300" />
            <h3 className="mt-3 font-display text-base font-bold text-[#0014E6]">
              {clients.length === 0 ? 'Votre carnet clients est vide' : 'Aucun client trouvé'}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {clients.length === 0
                ? 'Enregistrez vos clients habituels pour remplir vos factures en un clic.'
                : 'Essayez un autre mot-clé ou réinitialisez le filtre de commune.'}
            </p>
            {clients.length === 0 && (
              <button
                type="button"
                onClick={openNewForm}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0010B8]"
              >
                <Plus className="h-4 w-4" />
                Ajouter un premier client
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Nom / Entreprise</th>
                  <th className="px-4 py-3">Téléphone / WhatsApp</th>
                  <th className="px-4 py-3">Commune & Repère</th>
                  <th className="px-4 py-3 text-right">Documents</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((client) => {
                  const waDigits = normalizePhoneForWhatsApp(client.phone);
                  const count =
                    (docCountByClient.get(client.id) ?? 0) +
                    (docCountByClient.get(`name::${client.name.toLowerCase()}`) ?? 0);

                  return (
                    <tr key={client.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5">
                        <div className="font-semibold text-[#0F172A]">{client.name}</div>
                        {client.notes && (
                          <div className="mt-0.5 text-xs text-slate-400">{client.notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2 font-mono text-xs text-slate-700 whitespace-nowrap">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span>{client.phone || '—'}</span>
                          {waDigits && (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-[#15803D] hover:underline"
                              title="Ouvrir WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <div>
                            <span className="font-medium text-slate-800">
                              {client.commune || 'Kinshasa'}
                            </span>
                            {client.landmark && (
                              <span className="text-slate-500"> · {client.landmark}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {count}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onCreateInvoiceForClient(client)}
                            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
                          >
                            Facturer
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(client)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
                            aria-label="Modifier le client"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(client)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Supprimer le client"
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

      {/* Client Add/Edit Modal */}
      {formOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#05081F]/60 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-[#CBD5E1] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-base font-bold text-[#0014E6]">
                {editing ? 'Modifier le client' : 'Ajouter un client'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nom complet / Entreprise *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. : Société Congo Express ou M. Jean Mukendi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Téléphone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+243..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Commune de Kinshasa
                  </label>
                  <select
                    value={commune}
                    onChange={(e) => setCommune(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                  >
                    {KINSHASA_COMMUNES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Repère d’adresse
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Ex. : Près du Rond-Point Victoire, immeuble blanc 2e étage"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Notes internes (facultatif)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex. : Client régulier billets Dubaï"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0010B8]"
                >
                  {editing ? 'Enregistrer les modifications' : 'Ajouter le client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce client ?"
        message={`Le client « ${deleteTarget?.name ?? ''} » sera retiré du carnet local. Les factures déjà émises à son nom resteront intactes.`}
        confirmLabel="Supprimer"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteClient(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
