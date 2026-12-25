import { FormEvent, useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { LOCKOUT_DURATION_MS, MAX_ADMIN_ATTEMPTS } from '../constants/defaults';
import { AdminSecurityState } from '../types';
import { hashSecret } from '../utils/security';

interface AdminAuthModalProps {
  open: boolean;
  security: AdminSecurityState;
  onClose: () => void;
  onSuccess: (updatedSecurity: AdminSecurityState) => void;
  onFailedAttempt: (updatedSecurity: AdminSecurityState) => void;
}

export function AdminAuthModal({
  open,
  security,
  onClose,
  onSuccess,
  onFailedAttempt,
}: AdminAuthModalProps) {
  const [email, setEmail] = useState(security.adminEmail);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [nowTs, setNowTs] = useState(Date.now());

  useEffect(() => {
    if (!open) return;
    setEmail(security.adminEmail);
    setPin('');
    setError('');
    const interval = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [open, security.adminEmail]);

  if (!open) return null;

  const lockedUntilMs = security.lockedUntilIso ? new Date(security.lockedUntilIso).getTime() : 0;
  const remainingLockMs = Math.max(0, lockedUntilMs - nowTs);
  const isLocked = remainingLockMs > 0;
  const remainingMin = Math.floor(remainingLockMs / 60000);
  const remainingSec = Math.floor((remainingLockMs % 60000) / 1000);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLocked || submitting) return;

    setError('');
    setSubmitting(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const expectedEmail = security.adminEmail.trim().toLowerCase();
      const candidateHash = await hashSecret(pin, security.pinSalt);

      if (normalizedEmail === expectedEmail && candidateHash === security.pinHash) {
        const updated: AdminSecurityState = {
          ...security,
          failedAttempts: 0,
          lockedUntilIso: null,
        };
        onSuccess(updated);
      } else {
        const nextAttempts = security.failedAttempts + 1;
        if (nextAttempts >= MAX_ADMIN_ATTEMPTS) {
          const updated: AdminSecurityState = {
            ...security,
            failedAttempts: nextAttempts,
            lockedUntilIso: new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString(),
          };
          onFailedAttempt(updated);
          setError(
            `Accès verrouillé après ${MAX_ADMIN_ATTEMPTS} tentatives échouées. Veuillez patienter 5 minutes.`
          );
        } else {
          const updated: AdminSecurityState = {
            ...security,
            failedAttempts: nextAttempts,
            lockedUntilIso: null,
          };
          onFailedAttempt(updated);
          const left = MAX_ADMIN_ATTEMPTS - nextAttempts;
          setError(
            `Identifiants incorrects. ${left} tentative${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''} avant verrouillage.`
          );
        }
        setPin('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#05081F]/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#CBD5E1] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6EBF1] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0014E6] text-[#FFD152]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 id="admin-auth-title" className="font-display text-sm font-bold text-[#0014E6]">
                Accès Administrateur Technique
              </h2>
              <p className="text-xs text-slate-500">Gouvernance locale protégée</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {isLocked ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Accès temporairement verrouillé</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed">
                5 tentatives échouées ont été enregistrées. Nouvelle tentative possible dans{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {String(remainingMin).padStart(2, '0')}:{String(remainingSec).padStart(2, '0')}
                </span>
                .
              </p>
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Identifiant administrateur technique
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="off"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-pin"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Code d’accès local
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                  autoFocus
                  placeholder="Saisissez votre code"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-[#0014E6] focus:outline-none focus:ring-2 focus:ring-[#0014E6]/15"
                />
                {security.isDefaultPin && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Code initial par défaut : <span className="font-mono font-semibold text-slate-700">2026</span> (modifiable après connexion).
                  </p>
                )}
              </div>
            </>
          )}

          {error && !isLocked && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLocked || submitting}
              className="rounded-lg bg-[#0014E6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0010B8] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              {submitting ? 'Vérification…' : 'Déverrouiller'}
            </button>
          </div>

          <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            Session sécurisée avec déconnexion automatique après 5 minutes d’inactivité.
          </p>
        </form>
      </div>
    </div>
  );
}
