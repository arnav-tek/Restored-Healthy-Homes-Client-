begin;

alter table rhh_private.content_documents
  drop constraint content_documents_kind_check,
  add constraint content_documents_kind_check
  check (kind in ('resource','pathway','about','contact','terms','privacy','disclaimer','homeowner-guide'));

create function rhh_private.homeowner_guide_field_spec(kind_name text)
returns jsonb language sql immutable set search_path = '' as $$
  select case when kind_name = 'homeowner-guide' then
    '{"title":120,"introduction":1500,"mold-inspection":6000,"mold-remediation":6000,"healthy-renovations":6000,"healthy-builders":6000,"healthy-trades":6000,"healthy-designers":6000,"health-practitioners":6000,"mold-detection-dogs":6000}'::jsonb
  end
$$;
revoke all on function rhh_private.homeowner_guide_field_spec(text) from public, anon, authenticated;
grant execute on function rhh_private.homeowner_guide_field_spec(text) to rhh_admin_writer, rhh_public_reader;

create function rhh_private.check_homeowner_guide_for_publication(fields jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  section_key text;
  blocks text[];
  pair text[];
  row_text text;
  n integer;
  i integer;
begin
  if btrim(fields->>'title', E' \t\r\n') = '' or btrim(fields->>'introduction', E' \t\r\n') = '' then
    raise exception using errcode='22023',message='incomplete_homeowner_guide';
  end if;
  for section_key in
    select jsonb_object_keys(rhh_private.homeowner_guide_field_spec('homeowner-guide') - array['title','introduction'])
  loop
    blocks := regexp_split_to_array(btrim(replace(fields->>section_key, E'\r\n', E'\n'), E' \t\r\n'), E'\n([\t ]*\n)+');
    n := cardinality(blocks);
    if n <> (case when section_key = 'healthy-trades' then 8 else 6 end)
       or exists (select 1 from unnest(blocks) as part where btrim(part, E' \t\r\n') = '') then
      raise exception using errcode='22023',message='incomplete_guide_specialty';
    end if;
    for i in select unnest(case when n = 8 then array[2,4,6] else array[2,4] end)
    loop
      if blocks[i] !~ '^## [[:blank:]]*[^[:space:]]' or position(E'\n' in blocks[i]) > 0 then
        raise exception using errcode='22023',message='invalid_guide_heading';
      end if;
    end loop;
    foreach row_text in array string_to_array(blocks[3], E'\n')
    loop
      pair := string_to_array(row_text, ' | ');
      if cardinality(pair) <> 2 or exists (select 1 from unnest(pair) as val where btrim(val, E' \t') = '') then
        raise exception using errcode='22023',message='invalid_guide_credential';
      end if;
    end loop;
    for i in select unnest(case when n = 8 then array[5,7] else array[5] end)
    loop
      if exists (select 1 from unnest(string_to_array(blocks[i], E'\n')) as val where val !~ '^- [^[:space:]]') then
        raise exception using errcode='22023',message='invalid_guide_list';
      end if;
    end loop;
  end loop;
end $$;
revoke all on function rhh_private.check_homeowner_guide_for_publication(jsonb) from public, anon, authenticated;
grant execute on function rhh_private.check_homeowner_guide_for_publication(jsonb) to rhh_admin_writer, rhh_public_reader;

-- Extend the existing guarded definitions in place to retain their owners,
-- permissions, authorization, snapshots, version locking and legacy policy fixes.
do $migration$
declare
  definition text;
  old_kinds text := $list$'resource','pathway','about','contact','terms','privacy','disclaimer'$list$;
  new_kinds text := old_kinds || $list$,'homeowner-guide'$list$;
  signature text;
begin
  foreach signature in array array[
    'rhh_private.admin_content(jsonb)',
    'rhh_private.public_content(text,text,integer,text)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if position(old_kinds in definition) = 0 then raise exception 'Unexpected % baseline', signature; end if;
    execute replace(definition, old_kinds, new_kinds);
  end loop;

  definition := pg_get_functiondef('rhh_private.validate_content(text,jsonb,boolean)'::regprocedure);
  if position('spec:=specs->k;' in definition) = 0 or position('if publishing then' in definition) = 0 then
    raise exception 'Unexpected content validator baseline';
  end if;
  definition := replace(definition, 'spec:=specs->k;', 'spec:=coalesce(specs->k,rhh_private.homeowner_guide_field_spec(k));');
  definition := replace(definition, 'if publishing then', $sql$if k='homeowner-guide' then
   if publishing then perform rhh_private.check_homeowner_guide_for_publication(out); end if;
   return out;
 end if;
 if publishing then$sql$);
  execute definition;

  definition := pg_get_functiondef('rhh_private.content_public_fields(text,jsonb)'::regprocedure);
  if position('from jsonb_object_keys((' in definition) = 0 or position('::jsonb)->k) f' in definition) = 0 then
    raise exception 'Unexpected public content projection baseline';
  end if;
  definition := replace(definition,'from jsonb_object_keys((','from jsonb_object_keys(coalesce((');
  execute replace(definition,'::jsonb)->k) f','::jsonb)->k,rhh_private.homeowner_guide_field_spec(k))) f');
end $migration$;
commit;
