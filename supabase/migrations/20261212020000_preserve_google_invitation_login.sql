begin;
-- An OTP invitation may attach an email identity to an existing Google account.
-- A verified Google identity remains a valid login; do not force that parent to
-- replace it with a password just because an email identity now also exists.
create or replace function public.registration_password_required()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
  and not exists(select 1 from auth.identities g where g.user_id=u.id and g.provider='google')
  and (exists(select 1 from public.registration_password_setup s where s.user_id=u.id and s.completed_at is null)
    or (coalesce(u.encrypted_password,'')='' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='email'))))
$$;
revoke all on function public.registration_password_required() from public,anon;
grant execute on function public.registration_password_required() to authenticated;
commit;
