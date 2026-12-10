begin;
-- The browser cannot mark this step complete using editable user metadata.
-- Return only a boolean for the verified caller; never expose password hashes.
create or replace function public.registration_password_required()
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from auth.users u where u.id=auth.uid()
    and u.email_confirmed_at is not null and coalesce(u.encrypted_password,'')=''
    and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='email'))
$$;
revoke all on function public.registration_password_required() from public,anon;
grant execute on function public.registration_password_required() to authenticated;
commit;
