export const PASS_PRICE = "$5";
export const PASS_PERIOD = "month";
export const PASS_DAYS = 30;
export const PASS_QUOTA = 30;
export const PASS_LABEL = "Scan X Pass";

export type PassStatus = {
  signedIn: boolean;
  subscribed: boolean;
  expiresAt: string | null;
  scansUsed: number;
  scanQuota: number;
  scansLeft: number;
};

export const EMPTY_PASS: PassStatus = {
  signedIn: false,
  subscribed: false,
  expiresAt: null,
  scansUsed: 0,
  scanQuota: PASS_QUOTA,
  scansLeft: 0,
};
