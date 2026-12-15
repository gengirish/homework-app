-- Labels: the archive time comes from the database clock, whatever the client sends (rule 5 spirit,
-- B.8 review). Archiving still refuses a label that an open group uses; an archived label keeps its
-- first archive time.
create or replace function private.guard_archive() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.archived_at is not null and new.archived_at is not null then
    new.archived_at := old.archived_at;
    return new;
  end if;
  if exists (
    select 1 from public.groups g
    where g.archived_at is null
      and (case when tg_table_name = 'classes' then g.class_id else g.subject_id end) = new.id
  ) then
    raise exception 'in_use';
  end if;
  new.archived_at := now();
  return new;
end;
$$;

drop trigger guard_archive on public.classes;
drop trigger guard_archive on public.subjects;
create trigger guard_archive before update on public.classes for each row
  when (new.archived_at is not null and new.archived_at is distinct from old.archived_at)
  execute function private.guard_archive();
create trigger guard_archive before update on public.subjects for each row
  when (new.archived_at is not null and new.archived_at is distinct from old.archived_at)
  execute function private.guard_archive();
