-- Scan X Pass: per-user subscriber overlay. user_id is Better Auth text id.
create table if not exists scan_x_pass (
  user_id     text primary key,
  status      text not null default 'active',
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  scans_used  integer not null default 0,
  scan_quota  integer not null default 30
);
create index if not exists scan_x_pass_expires_idx on scan_x_pass (expires_at);
