-- Who may act, and who teaches whom. Design section 4, matrix section 3.
-- Every helper is stable, runs with its owner's rights, has an empty search_path and returns
-- only true or false. Policies call them, so signed-in users may execute them; the API doesn't
-- expose this schema.

-- People who can act -----------------------------------------------------------------------------

create function private.may_act(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = p_user and status = 'active' and not must_change_password
  );
$$;

-- A token outlives its session. This makes sign-out, and ending sessions, take effect at once (C44).
-- Auth also signs people in with a link or code sent by email, if asked directly. The school can have
-- typed a stranger's address, so only a sign-in with a password counts. `amr` is in the signed token.
create function private.has_live_session() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s
    where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and s.user_id = auth.uid()
      and (s.not_after is null or s.not_after > now())
  ) and coalesce(auth.jwt() -> 'amr' @> '[{"method": "password"}]', false);
$$;

create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.may_act(auth.uid()) and private.has_live_session();
$$;

create function private.has_role(p_user uuid, p_role public.user_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_user and role = p_role);
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(auth.uid(), 'admin') and private.is_active();
$$;

create function private.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(auth.uid(), 'teacher') and private.is_active();
$$;

create function private.is_student() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(auth.uid(), 'student') and private.is_active();
$$;

-- Who teaches whom -------------------------------------------------------------------------------

-- A direct assignment for the subject replaces the class assignment for that student (C2).
-- Looks at allocation only, whatever the two people's status.
create function private.assigned_as(p_teacher uuid, p_student uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when exists (
      select 1 from public.teacher_assignments a
      where a.student_id = p_student and a.subject_id = p_subject and a.ended_at is null
    ) then exists (
      select 1 from public.teacher_assignments a
      where a.student_id = p_student and a.subject_id = p_subject and a.ended_at is null
        and a.teacher_id = p_teacher
    )
    else exists (
      select 1
      from public.class_members m
      join public.teacher_assignments a
        on a.class_id = m.class_id and (a.section_id is null or a.section_id = m.section_id)
      where m.student_id = p_student and m.ended_at is null
        and a.teacher_id = p_teacher and a.subject_id = p_subject and a.ended_at is null
    )
  end;
$$;

create function private.teaches_as(p_teacher uuid, p_student uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_teacher and role = 'teacher' and status = 'active')
    and exists (select 1 from public.profiles where id = p_student and role = 'student' and status <> 'deactivated')
    and private.assigned_as(p_teacher, p_student, p_subject);
$$;

create function private.teaches(p_student uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and private.teaches_as(auth.uid(), p_student, p_subject);
$$;

create function private.is_pair(p_teacher uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from (
      select distinct a.subject_id from public.teacher_assignments a
      where a.teacher_id = p_teacher and a.ended_at is null
    ) taught
    where private.teaches_as(p_teacher, p_student, taught.subject_id)
  );
$$;

-- Used only to decide whether a conversation closes. Status plays no part (design section 4.2).
create function private.is_allocated_pair(p_teacher uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from (
      select distinct a.subject_id from public.teacher_assignments a
      where a.teacher_id = p_teacher and a.ended_at is null
    ) taught
    where private.assigned_as(p_teacher, p_student, taught.subject_id)
  );
$$;

-- Classes, sections and subjects that apply to the caller ----------------------------------------

create function private.teaches_subject(p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1 from public.teacher_assignments a
    where a.teacher_id = auth.uid() and a.subject_id = p_subject and a.ended_at is null
  );
$$;

create function private.sees_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (
    private.is_teacher() and exists (
      select 1 from public.teacher_assignments a
      where a.teacher_id = auth.uid() and a.ended_at is null
        and (
          a.class_id = p_class
          or exists (
            select 1 from public.class_members m
            where m.student_id = a.student_id and m.class_id = p_class and m.ended_at is null
          )
        )
    )
  ) or (
    private.is_student() and exists (
      select 1 from public.class_members m
      where m.student_id = auth.uid() and m.class_id = p_class and m.ended_at is null
    )
  );
$$;

create function private.sees_section(p_class uuid, p_section uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (
    private.is_teacher() and exists (
      select 1 from public.teacher_assignments a
      where a.teacher_id = auth.uid() and a.ended_at is null
        and (
          (a.class_id = p_class and (a.section_id is null or a.section_id = p_section))
          or exists (
            select 1 from public.class_members m
            where m.student_id = a.student_id and m.section_id = p_section and m.ended_at is null
          )
        )
    )
  ) or (
    private.is_student() and exists (
      select 1 from public.class_members m
      where m.student_id = auth.uid() and m.section_id = p_section and m.ended_at is null
    )
  );
$$;

-- True when this current assignment is one that makes its teacher the caller's teacher.
-- Takes the columns, not the id, so it also works for a row being written.
create function private.covers_me(p_teacher uuid, p_subject uuid, p_class uuid, p_section uuid, p_student uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_student()
    and case
      when p_student is not null then p_student = auth.uid()
      else exists (
        select 1 from public.class_members m
        where m.student_id = auth.uid() and m.ended_at is null
          and m.class_id = p_class and (p_section is null or m.section_id = p_section)
      )
      and not exists (
        select 1 from public.teacher_assignments d
        where d.student_id = auth.uid() and d.subject_id = p_subject and d.ended_at is null
      )
    end
    and private.teaches_as(p_teacher, auth.uid(), p_subject);
$$;

-- Homework ---------------------------------------------------------------------------------------

create function private.is_responsible(p_homework uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.homework_recipients r
    join public.homework h on h.id = r.homework_id
    where r.homework_id = p_homework and r.student_id = p_student and r.teacher_id = auth.uid()
      and private.teaches(p_student, h.subject_id)
  );
$$;

-- Responsible for at least one recipient. The author is checked on the row itself.
create function private.handles_homework(p_homework uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1
    from public.homework_recipients r
    join public.homework h on h.id = r.homework_id
    where r.homework_id = p_homework and r.teacher_id = auth.uid()
      and private.teaches_as(auth.uid(), r.student_id, h.subject_id)
  );
$$;

create function private.is_recipient(p_homework uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_student() and exists (
    select 1
    from public.homework_recipients r
    join public.homework h on h.id = r.homework_id
    where r.homework_id = p_homework and r.student_id = auth.uid() and h.status = 'published'
  );
$$;

create function private.sees_subject(p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (
    private.is_teacher() and (
      private.teaches_subject(p_subject)
      or exists (
        select 1 from public.homework h
        where h.subject_id = p_subject and (h.teacher_id = auth.uid() or private.handles_homework(h.id))
      )
    )
  ) or (
    private.is_student() and (
      exists (
        select 1 from public.teacher_assignments a
        where a.subject_id = p_subject and a.ended_at is null
          and private.teaches_as(a.teacher_id, auth.uid(), p_subject)
      )
      or exists (
        select 1 from public.homework h
        join public.homework_recipients r on r.homework_id = h.id and r.student_id = auth.uid()
        where h.subject_id = p_subject and h.status = 'published'
      )
    )
  );
$$;

-- The caller owns the group and teaches this student the group's subject now.
create function private.may_group(p_group uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group and g.teacher_id = auth.uid() and private.teaches(p_student, g.subject_id)
  );
$$;

-- The caller wrote the homework and, for a target that names a student, still teaches them.
create function private.sees_target(p_homework uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1 from public.homework h
    where h.id = p_homework and h.teacher_id = auth.uid()
      and (p_student is null or private.teaches(p_student, h.subject_id))
  );
$$;

create function private.authors_draft(p_homework uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1 from public.homework h
    where h.id = p_homework and h.teacher_id = auth.uid() and h.status = 'draft'
  );
$$;

-- Each kind of target that is set must be allowed. The table's check makes sure exactly one is.
create function private.may_target(
  p_homework uuid, p_class uuid, p_section uuid, p_group uuid, p_student uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.authors_draft(p_homework) and exists (
    select 1 from public.homework h
    where h.id = p_homework
      and (
        p_class is null or exists (
          select 1 from public.class_members m
          where m.class_id = p_class and m.ended_at is null
            and (p_section is null or m.section_id = p_section)
            and private.teaches(m.student_id, h.subject_id)
        )
      )
      and (
        p_group is null or exists (
          select 1 from public.groups g
          where g.id = p_group and g.teacher_id = auth.uid() and g.subject_id = h.subject_id
        )
      )
      and (p_student is null or private.teaches(p_student, h.subject_id))
  );
$$;

-- Submissions ------------------------------------------------------------------------------------

create function private.owns_submission(p_submission uuid, p_draft_only boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_student() and exists (
    select 1 from public.submissions s
    where s.id = p_submission and s.student_id = auth.uid()
      and (not p_draft_only or s.status = 'draft')
  );
$$;

-- Never true for a draft: a teacher must not see unfinished work.
create function private.marks_submission(p_submission uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission and s.status <> 'draft'
      and private.is_responsible(s.homework_id, s.student_id)
  );
$$;

-- Chat -------------------------------------------------------------------------------------------

-- For a named person, without the session check. Used by the server for attachments.
create function private.in_chat_as(p_user uuid, p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.may_act(p_user) and exists (
    select 1 from public.conversations c
    where c.id = p_conversation and c.closed_at is null
      and p_user in (c.teacher_id, c.student_id)
      and private.is_pair(c.teacher_id, c.student_id)
  );
$$;

create function private.in_chat(p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_live_session() and private.in_chat_as(auth.uid(), p_conversation);
$$;

create function private.may_join(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and case
    when p_topic = 'user:' || auth.uid()::text then true
    when p_topic ~ '^conversation:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.in_chat(substr(p_topic, 14)::uuid)
    else false
  end;
$$;

-- Policies run as the signed-in user, who therefore needs these two grants.
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;
