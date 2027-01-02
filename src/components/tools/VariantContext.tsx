import { createContext, useContext } from 'react';
import type { ToolVariant } from '../../data/toolVariants';

/** Set on the special pages, so a tool can show another heading and start with other settings. */
export const VariantContext = createContext<ToolVariant | null>(null);
export const useVariant = () => useContext(VariantContext);
