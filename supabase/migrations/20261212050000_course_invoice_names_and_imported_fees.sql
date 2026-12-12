begin;
-- Match the browser and server-generated invoice descriptions.
create or replace function public.invoice_english_text(p_text text,p_fallback text default 'Course Charge')
returns text language plpgsql immutable set search_path=public as $$
declare result text:=coalesce(p_text,'');pair text[];
begin
  foreach pair slice 1 in array array[
    ['首期按半月收取，注册费减免。','First month prorated; registration fee waived.'],
    ['首期校车月费','First Month Transportation Fee'],
    ['首期月费','First Month Tuition'],
    ['学期校车费','Semester Transportation Fee'],
    ['学期学费','Semester Tuition'],
    ['书本/材料费','Books / Materials Fee'],
    ['书本费','Books Fee'],
    ['材料费','Materials Fee'],
    ['服装费','Clothing Fee'],
    ['注册费','Registration Fee'],
    ['马立平中文','Ma Liping Chinese'],
    ['马力平中文','Ma Liping Chinese'],
    ['小工匠','Little Artisans'],
    ['沥粉画','Lifen Painting'],
    ['尤克里里','Ukulele'],
    ['声乐','Vocal Music'],
    ['学前班','PreK'],
    ['幼儿园','Kindergarten'],
    ['一年级','Grade 1'],
    ['二年级','Grade 2'],
    ['三年级','Grade 3'],
    ['四年级','Grade 4'],
    ['五年级','Grade 5'],
    ['一阶',' - Level 1'],
    ['二阶',' - Level 2'],
    ['三阶',' - Level 3'],
    ['课后班','Aftercare'],
    ['中文','Chinese'],
    ['数学','Math'],
    ['阅读','Reading'],
    ['美术','Art'],
    ['音乐','Music'],
    ['舞蹈','Dance'],
    ['营队','Camp'],
    ['（每月 $',' ($'],
    ['，学期 ','/month; '],
    [' 个月）',' months per semester)'],
    ['·',' - '],
    ['整学期','Full Semester'],
    ['一次性','One-time']
  ] loop result:=replace(result,pair[1],pair[2]);end loop;
  result:=regexp_replace(result,'([[:space:]]*-[[:space:]]*){2,}',' - ','g');
  result:=regexp_replace(result,'[[:space:]]+',' ','g');
  if result ~ '[一-鿿㐀-䶿]' then return p_fallback;end if;
  return coalesce(nullif(btrim(result),''),p_fallback);
end $$;
revoke all on function public.invoice_english_text(text,text) from public,anon,authenticated;

-- The spreadsheet import used the former single book/material/clothing flag.
-- Correct only unbilled imported selections whose current catalog now puts the
-- charge under materials (art) or clothing (dance). Never add charges to an
-- existing invoice, infer an optional purchase, or change catalog prices.
update public.application_course_choices choice
set include_book_fee=false,
    include_material_fee=case when c.category='美术' then true else choice.include_material_fee end,
    include_clothing_fee=case when c.category='舞蹈' then true else choice.include_clothing_fee end
from public.applications a,public.courses c
where choice.application_id=a.id and choice.course_id=c.id and a.course_id=c.id
  and a.admin_notes like '由学校从春季报名表第 % 行导入；%'
  and a.parent_notes like '%Includes%'
  and a.superseded_at is null and a.dropped_at is null
  and choice.include_book_fee and c.book_fee_cents=0
  and ((c.category='美术' and c.material_fee_cents>0 and not choice.include_material_fee)
    or (c.category='舞蹈' and c.clothing_fee_cents>0 and not choice.include_clothing_fee))
  and not exists(select 1 from public.invoices i where i.status<>'void'
    and (i.application_id=a.id or exists(select 1 from public.invoice_items item where item.invoice_id=i.id and item.application_id=a.id)));

notify pgrst,'reload schema';
commit;
