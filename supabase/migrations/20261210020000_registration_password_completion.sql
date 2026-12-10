begin;
-- Email OTP creates an internal random password, so a nonempty password hash
-- does not prove that the parent has chosen their login password.
create table if not exists public.registration_password_setup (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 completed_at timestamptz
);
alter table public.registration_password_setup enable row level security;
revoke all on public.registration_password_setup from public,anon,authenticated;

create or replace function public.track_registration_password_setup()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.raw_app_meta_data->>'provider'='email' and new.raw_user_meta_data->>'registration_flow'='email_first_v1' then
   insert into public.registration_password_setup(user_id) values(new.id) on conflict do nothing;
  end if;
 elsif new.email_confirmed_at is not null and new.encrypted_password is distinct from old.encrypted_password then
  update public.registration_password_setup set completed_at=clock_timestamp() where user_id=new.id and completed_at is null;
 end if;
 return new;
end $$;
revoke all on function public.track_registration_password_setup() from public,anon,authenticated;
drop trigger if exists track_registration_password_setup on auth.users;
create trigger track_registration_password_setup after insert or update of encrypted_password on auth.users
 for each row execute function public.track_registration_password_setup();

create or replace function public.registration_password_required()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
  and (exists(select 1 from public.registration_password_setup s where s.user_id=u.id and s.completed_at is null)
    or (coalesce(u.encrypted_password,'')='' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='email'))))
$$;
revoke all on function public.registration_password_required() from public,anon;
grant execute on function public.registration_password_required() to authenticated;
commit;
