begin;
do $$begin
 if to_regclass('qa_environment.schema_migrations') is null then raise exception 'This fixture is restricted to the QA database';end if;
end $$;
-- Only school-controlled test aliases; no production parents are copied and
-- this SQL neither creates Auth accounts nor invokes any email API.
insert into public.school_parent_registration_invitations(email,full_name,source,created_by)
select v.email,v.name,'QA 测试',p.id
from (values ('glimmergroveacademy+qa-invite1@gmail.com','QA 测试家长一'),('glimmergroveacademy+qa-invite2@gmail.com','QA 测试家长二')) v(email,name)
cross join lateral (select id from public.profiles where role='admin' order by case when lower(email)='glimmergroveacademy@gmail.com' then 0 else 1 end,id limit 1) p
on conflict(email) do nothing;
commit;
