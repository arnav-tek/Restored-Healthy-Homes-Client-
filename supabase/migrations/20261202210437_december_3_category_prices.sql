-- Check the client catalog before changing the two protected prices.
do $$
begin
  lock table rhh.categories in access exclusive mode;

  if not exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'rhh.categories'::regclass
      and tgname = 'protect_category_configuration'
      and tgfoid = 'rhh_private.protect_category_configuration()'::regprocedure
      and tgenabled = 'O'
  ) then
    raise exception 'Expected enabled category configuration guard';
  end if;

  if exists (
    select 1
    from (values
      ('mold-inspection', 79, 129),
      ('mold-remediation', 129, 129),
      ('healthy-renovations', 129, 129),
      ('healthy-builders', 200, 129),
      ('healthy-trades', 129, 129),
      ('healthy-designers', 129, 129),
      ('health-practitioners', 129, 129),
      ('mold-detection-dogs', 79, 79)
    ) as expected(id, old_price, new_price)
    left join rhh.categories as category using (id)
    where category.id is null
      or category.monthly_usd not in (expected.old_price, expected.new_price)
  ) then
    raise exception 'Unexpected December 3 category pricing baseline';
  end if;

  -- The exclusive lock keeps concurrent writes out until the guard is back on.
  alter table rhh.categories disable trigger protect_category_configuration;
  update rhh.categories
  set monthly_usd = 129
  where (id = 'mold-inspection' and monthly_usd = 79)
     or (id = 'healthy-builders' and monthly_usd = 200);
  alter table rhh.categories enable trigger protect_category_configuration;

  if (select count(*) from rhh.categories
      where id in ('mold-inspection', 'healthy-builders') and monthly_usd = 129) <> 2 then
    raise exception 'December 3 category price correction failed';
  end if;
end
$$;
