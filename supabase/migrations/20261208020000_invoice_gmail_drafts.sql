begin;
-- Only the server service role can read encrypted Google credentials or claim
-- a draft. Authenticated administrators use the verified server endpoints.
create table if not exists public.school_gmail_connection(
  email text primary key check(email='glimmergroveacademy@gmail.com'),
  encrypted_refresh_token text not null,
  connected_by uuid references auth.users(id),
  connected_at timestamptz not null default now()
);
create table if not exists public.invoice_gmail_drafts(
  invoice_id uuid not null references public.invoices(id),
  fingerprint text not null,
  message_id text not null,
  status text not null check(status in ('creating','ready','uncertain')),
  draft_id text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key(invoice_id,fingerprint)
);
alter table public.school_gmail_connection enable row level security;
alter table public.invoice_gmail_drafts enable row level security;
revoke all on public.school_gmail_connection,public.invoice_gmail_drafts from public,anon,authenticated;
grant all on public.school_gmail_connection,public.invoice_gmail_drafts to service_role;
notify pgrst,'reload schema';
commit;
