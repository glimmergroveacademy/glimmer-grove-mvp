begin;
create extension if not exists pg_cron with schema pg_catalog;
-- 05:00 UTC is midnight in America/Chicago on August 1. Running daily also
-- catches up safely after downtime; grade_school_year prevents duplicate work.
select cron.schedule('advance-student-grades-august-1','0 5 * * *','select public.advance_student_grades();');
commit;
