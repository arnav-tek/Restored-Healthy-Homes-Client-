begin;

-- Navigation needs the caller's role only. A confirmed account without an
-- application account row can still use the ordinary member entry points.
create function rhh_private.account_navigation_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare caller_id uuid := rhh_private.confirmed_user_id();
begin
  return coalesce(
    (select a.role from rhh.accounts as a where a.user_id = caller_id),
    'member'
  );
end;
$$;
revoke all on function rhh_private.account_navigation_role() from public, anon, authenticated;
grant execute on function rhh_private.account_navigation_role() to authenticated;

create function public.rhh_account_navigation_role() returns text
language sql stable security invoker set search_path = '' as $$
  select rhh_private.account_navigation_role();
$$;
revoke all on function public.rhh_account_navigation_role() from public, anon, authenticated;
grant execute on function public.rhh_account_navigation_role() to authenticated;

notify pgrst, 'reload schema';
commit;
