import { createContext, useContext, type ReactNode } from 'react';
import { NO_ADS, type AdsConfig } from '../config/adsConfig';

const AdContext = createContext<AdsConfig>(NO_ADS);

/** Gives ad units the settings from the server. Ads are off until they arrive. */
export function AdProvider({ children, config = NO_ADS }: { children: ReactNode; config?: AdsConfig }) {
  return <AdContext.Provider value={config}>{children}</AdContext.Provider>;
}

export const useAdsConfig = () => useContext(AdContext);
