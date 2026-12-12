begin;
-- A backend data correction, including archived applications, without changing
-- school review states, fee choices, or frozen invoice/audit snapshots.
set local request.jwt.claim.role='service_role';

create function pg_temp.without_import_provenance(p_text text)
returns text language sql immutable strict as $$
  select case when cleaned<>p_text then btrim(cleaned,E' \t\r\n') else p_text end
  from (select regexp_replace(p_text,
    '(由学校从)?([0-9]{4})?春季报名表(第[[:space:]]*[0-9]+[[:space:]]*行)?导入([（(]Excel[[:space:]]*第[[:space:]]*[0-9]+[[:space:]]*行[）)])?[[:space:]]*[；;，,。.]?[[:space:]]*',
    '', 'g') as cleaned) x;
$$;

update public.students set notes=pg_temp.without_import_provenance(notes)
where notes is distinct from pg_temp.without_import_provenance(notes);
update public.student_admin_notes set notes=pg_temp.without_import_provenance(notes),updated_at=now()
where notes is distinct from pg_temp.without_import_provenance(notes);
update public.applications set parent_notes=pg_temp.without_import_provenance(parent_notes),admin_notes=pg_temp.without_import_provenance(admin_notes)
where parent_notes is distinct from pg_temp.without_import_provenance(parent_notes)
   or admin_notes is distinct from pg_temp.without_import_provenance(admin_notes);
update public.transport_requests set schedule_note=pg_temp.without_import_provenance(schedule_note),admin_notes=pg_temp.without_import_provenance(admin_notes)
where schedule_note is distinct from pg_temp.without_import_provenance(schedule_note)
   or admin_notes is distinct from pg_temp.without_import_provenance(admin_notes);

drop function pg_temp.without_import_provenance(text);
commit;
