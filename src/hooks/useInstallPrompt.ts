import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function useInstallPrompt() {
  const [eventoDiferido, setEventoDiferido] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [instalada, setInstalada] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true
    );
  });
  const [esIOS] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent.toLowerCase();
    return /iphone|ipad|ipod/.test(ua);
  });

  useEffect(() => {
    const onBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      setEventoDiferido(ev as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setEventoDiferido(null);
      setInstalada(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function instalar() {
    if (!eventoDiferido) return false;
    await eventoDiferido.prompt();
    const res = await eventoDiferido.userChoice;
    if (res?.outcome === 'accepted') {
      setEventoDiferido(null);
      setInstalada(true);
      return true;
    }
    return false;
  }

  return {
    puedeInstalar: !instalada && Boolean(eventoDiferido),
    mostrarGuiaIOS: !instalada && !eventoDiferido && esIOS,
    instalada,
    instalar,
  };
}
