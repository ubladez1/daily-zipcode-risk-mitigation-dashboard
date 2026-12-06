/**
 * AdSense ids come from Vite env vars (inlined at build time). Leave them
 * unset to keep the slots reserved and load no ad script.
 *   VITE_ADSENSE_CLIENT=ca-pub-xxxxxxxxxxxxxxxx
 *   VITE_ADSENSE_SLOT_TOP=1234567890
 *   VITE_ADSENSE_SLOT_BOTTOM=1234567890
 */
const read = (v: string | undefined) => (v ?? "").trim();

export const ADSENSE_CLIENT = read(import.meta.env.VITE_ADSENSE_CLIENT);
export const ADSENSE_SLOT_TOP = read(import.meta.env.VITE_ADSENSE_SLOT_TOP);
export const ADSENSE_SLOT_BOTTOM = read(import.meta.env.VITE_ADSENSE_SLOT_BOTTOM);
