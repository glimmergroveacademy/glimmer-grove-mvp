begin;
-- Keep existing receipts unchanged; new offline invoices use Zelle.
alter table public.invoices alter column payment_provider set default 'zelle';
notify pgrst,'reload schema';
commit;
