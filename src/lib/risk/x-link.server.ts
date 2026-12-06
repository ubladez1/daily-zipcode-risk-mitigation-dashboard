import { getSql } from "@/lib/db";

export type XLink = {
  signedIn: boolean;
  xConnected: boolean;
};

export async function readXLink(userId: string | null): Promise<XLink> {
  if (!userId) return { signedIn: false, xConnected: false };
  const sql = await getSql();
  const rows = await sql<{ providerId: string }>`
    select "providerId" from account where "userId" = ${userId}
  `;
  const xConnected = rows.some(
    (r) => r.providerId === "grok-x" || r.providerId === "twitter" || r.providerId === "x",
  );
  return { signedIn: true, xConnected };
}
