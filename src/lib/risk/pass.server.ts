import { getSql } from "@/lib/db";
import { EMPTY_PASS, PASS_DAYS, PASS_QUOTA, type PassStatus } from "./pass";

type Row = {
  status: string;
  expires_at: string | Date;
  scans_used: number | string;
  scan_quota: number | string;
};

function asNum(v: number | string | undefined, fallback: number) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function fromRow(row: Row | undefined, signedIn: boolean): PassStatus {
  if (!signedIn) return EMPTY_PASS;
  if (!row) {
    return { ...EMPTY_PASS, signedIn: true };
  }
  const exp = new Date(row.expires_at).getTime();
  const active = row.status === "active" && Number.isFinite(exp) && exp > Date.now();
  const used = asNum(row.scans_used, 0);
  const quota = asNum(row.scan_quota, PASS_QUOTA);
  return {
    signedIn: true,
    subscribed: active,
    expiresAt: Number.isFinite(exp) ? new Date(exp).toISOString() : null,
    scansUsed: used,
    scanQuota: quota,
    scansLeft: active ? Math.max(0, quota - used) : 0,
  };
}

export async function readPass(userId: string | null): Promise<PassStatus> {
  if (!userId) return EMPTY_PASS;
  const sql = await getSql();
  const rows = await sql<Row>`
    select status, expires_at, scans_used, scan_quota
    from scan_x_pass
    where user_id = ${userId}
  `;
  return fromRow(rows[0], true);
}

export async function activatePass(userId: string): Promise<PassStatus> {
  const current = await readPass(userId);
  if (current.subscribed) return current;
  const sql = await getSql();
  const expires = new Date(Date.now() + PASS_DAYS * 86400000).toISOString();
  await sql`
    insert into scan_x_pass (user_id, status, started_at, expires_at, scans_used, scan_quota)
    values (${userId}, 'active', now(), ${expires}, 0, ${PASS_QUOTA})
    on conflict (user_id) do update set
      status = 'active',
      started_at = now(),
      expires_at = excluded.expires_at,
      scans_used = 0,
      scan_quota = ${PASS_QUOTA}
  `;
  return readPass(userId);
}

export async function consumeScan(userId: string): Promise<PassStatus> {
  const sql = await getSql();
  await sql`
    update scan_x_pass
    set scans_used = scans_used + 1
    where user_id = ${userId}
      and status = 'active'
      and expires_at > now()
      and scans_used < scan_quota
  `;
  return readPass(userId);
}
