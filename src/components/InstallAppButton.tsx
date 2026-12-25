import { useEffect, useState } from 'react';
import { Download, ExternalLink, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isElectron, setIsElectron] = useState<boolean>(
    () => typeof window !== 'undefined' && Boolean(window.etsBamAPI)
  );
  const [isInIframe, setIsInIframe] = useState<boolean>(() => detectInIframe());
  const [isIOS, setIsIOS] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const electronDetected = Boolean(window.etsBamAPI);
    setIsElectron(electronDetected);
    if (electronDetected) return;

    setIsInstalled(detectStandalone());
    setIsInIframe(detectInIframe());

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setShowHelp(false);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    };

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  // Masquage automatique sous Electron ou lorsque l'application est déjà installée en mode standalone
  if (isElectron || isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          setShowHelp(false);
          return;
        }
      } catch {
        setShowHelp(true);
      }
      return;
    }
    setShowHelp((prev) => !prev);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E6A800] px-3.5 py-2.5 text-xs font-bold text-[#0F172A] shadow-sm transition-colors hover:bg-[#C99100] whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Installer sur cet appareil</span>
      </button>

      {showHelp && (
        <div
          className="relative rounded-lg border border-white/25 bg-[#0010B8] p-3 text-[11px] leading-relaxed text-white"
          role="note"
        >
          <button
            type="button"
            onClick={() => setShowHelp(false)}
            aria-label="Fermer l’aide d’installation"
            className="absolute right-2 top-2 rounded p-0.5 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          {isInIframe ? (
            <>
              <p className="pr-5 font-semibold text-[#FFD152]">Aperçu détecté</p>
              <p className="mt-1 text-white/95">
                Ouvrez l’application dans un nouvel onglet pour l’installer.
              </p>
              <a
                href={typeof window !== 'undefined' ? window.location.href : './'}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/25"
              >
                <ExternalLink className="h-3 w-3" />
                Ouvrir dans un nouvel onglet
              </a>
            </>
          ) : isIOS ? (
            <>
              <p className="pr-5 font-semibold text-[#FFD152]">Installation sur iPhone / iPad</p>
              <p className="mt-1 text-white/90">
                Dans Safari, appuyez sur <strong>Partager</strong> puis sur{' '}
                <strong>Sur l’écran d’accueil</strong>.
              </p>
            </>
          ) : (
            <>
              <p className="pr-5 font-semibold text-[#FFD152]">Installation manuelle</p>
              <p className="mt-1 text-white/90">
                Menu du navigateur → <strong>Installer l’application</strong> /{' '}
                <strong>Ajouter à l’écran d’accueil</strong>.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
