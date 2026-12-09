-- QA-only repair for accounts imported without production recovery/session
-- tokens. GoTrue expects empty text instead of NULL in these auxiliary fields.
-- Keep all existing non-null values, passwords, identities and permissions.
begin;
do $$begin
  if to_regclass('qa_environment.schema_migrations') is null then
    raise exception 'This account repair is restricted to the QA database';
  end if;
end $$;
update auth.users set
  confirmation_token=coalesce(confirmation_token,''),
  recovery_token=coalesce(recovery_token,''),
  email_change=coalesce(email_change,''),
  email_change_token_new=coalesce(email_change_token_new,''),
  email_change_token_current=coalesce(email_change_token_current,''),
  phone_change=coalesce(phone_change,''),
  phone_change_token=coalesce(phone_change_token,''),
  reauthentication_token=coalesce(reauthentication_token,'')
where confirmation_token is null or recovery_token is null or email_change is null
  or email_change_token_new is null or email_change_token_current is null
  or phone_change is null or phone_change_token is null or reauthentication_token is null;
commit;
