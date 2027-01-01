import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isAdTestHost } from '../config/adsConfig';
import { fetchPublicConfig, type PublicSiteConfig } from '../lib/api';

export type ConsentChoice = 'unset' | 'granted' | 'non_personalized';

interface AdContextValue {
  config: PublicSiteConfig['ads'];
  consent: ConsentChoice;
  setConsent: (choice: 'granted' | 'non_personalized') => void;
  scriptLoaded: boolean;
  adTest: boolean;
}

const CONSENT_STORAGE_KEY = 'amchipdf_ad_consent_v1';

const DEFAULT_AD_CONFIG: PublicSiteConfig['ads'] = {
  enabled: import.meta.env.VITE_ADSENSE_ENABLED === 'true',
  clientId: (import.meta.env.VITE_ADSENSE_CLIENT_ID as string | undefined)?.trim() || '',
  slotHome: (import.meta.env.VITE_ADSENSE_SLOT_HOME as string | undefined)?.trim() || '',
  slotTool: (import.meta.env.VITE_ADSENSE_SLOT_TOOL as string | undefined)?.trim() || '',
  slotGuide: (import.meta.env.VITE_ADSENSE_SLOT_GUIDE as string | undefined)?.trim() || '',
  slotSidebar: (import.meta.env.VITE_ADSENSE_SLOT_SIDEBAR as string | undefined)?.trim() || '',
  autoAdsEnabled: false,
};

const AdContext = createContext<AdContextValue>({
  config: DEFAULT_AD_CONFIG,
  consent: 'unset',
  setConsent: () => {},
  scriptLoaded: false,
  adTest: true,
});

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  }
}

export function AdProvider({
  children,
  serverConfig,
  siteDomain,
}: {
  children: ReactNode;
  serverConfig?: PublicSiteConfig['ads'];
  siteDomain?: string;
}) {
  const [config, setConfig] = useState<PublicSiteConfig['ads']>(serverConfig || DEFAULT_AD_CONFIG);
  const [consent, setConsentState] = useState<ConsentChoice>(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved === 'granted') return 'granted';
      if (saved === 'non_personalized' || saved === 'denied') return 'non_personalized';
    } catch {
      // storage unavailable
    }
    return 'unset';
  });
  const [scriptLoaded, setScriptLoaded] = useState(false);

  useEffect(() => {
    if (serverConfig) {
      setConfig(serverConfig);
      return;
    }
    fetchPublicConfig()
      .then((pub) => setConfig(pub.ads))
      .catch(() => {});
  }, [serverConfig]);

  const setConsent = (choice: 'granted' | 'non_personalized') => {
    setConsentState(choice);
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const validClient = /^ca-pub-\d{10,20}$/.test(config.clientId);
    if (!config.enabled || !validClient || consent === 'unset') return;

    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consent === 'non_personalized' ? 1 : 0;

    if (scriptLoaded) return;

    const existing = document.querySelector(
      'script[data-amchi-adsense="true"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
    );
    if (existing) {
      setScriptLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.amchiAdsense = 'true';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      config.clientId
    )}`;
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);
  }, [config.clientId, config.enabled, consent, scriptLoaded]);

  const adTest = isAdTestHost(window.location.hostname, siteDomain);

  return (
    <AdContext.Provider value={{ config, consent, setConsent, scriptLoaded, adTest }}>
      {children}
    </AdContext.Provider>
  );
}

export function useAdContext() {
  return useContext(AdContext);
}
