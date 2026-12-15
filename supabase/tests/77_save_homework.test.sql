-- docs/rls-matrix.md section 5: M-function-49 save_homework and M-function-50 count_homework_audience.
-- tA wrote hw_draft (maths). Its targets: section SA, s1 and s6 by name, and group g_tA (s1 and s6).
-- s6 was moved to tNew, so tA can't see the target that names s6, nor s6's place in the group.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- The text of a call that saves hw_draft with the given targets.
create function t.save(targets text, hw text default 't.id(''hw_draft'')', subject text default 'math') returns text
language sql immutable as $$
  select format('select public.save_homework(t.id(%L), ''Tap saved'', %s, %s, ''Read this'', now() + interval ''3 days'', 20)', subject, targets, hw)
$$;
create function t.one(kind text, k text) returns text language sql immutable as $$
  select format('jsonb_build_array(jsonb_build_object(%L, t.id(%L)))', kind, k)
$$;

-- ===== M-function-49 save_homework ==============================================================
select t.x('M-function-49/AT: the gap this closes: she sees three of the four targets, not the one that names s6', 'tA',
  $$select 1 from public.homework_targets where homework_id = t.id('hw_draft')$$, '3');
select t.xe('M-function-49/AT: saving replaces every target, the hidden one included', 'tA', t.save(t.one('student_id', 's1')),
  $$select count(*)::text || '/' || count(*) filter (where student_id = t.id('s1'))::text from public.homework_targets where homework_id = t.id('hw_draft')$$,
  null, '1|1/1');
select t.xe('M-function-49/AT: the other columns are saved, and it stays a draft', 'tA', t.save($$'[]'$$),
  $$select concat_ws(',', title, instructions, max_marks, status, teacher_id = t.id('tA'), deadline = now() + interval '3 days') from public.homework where id = t.id('hw_draft')$$,
  null, '1|Tap saved,Read this,20.00,draft,t,t');
select t.xe('M-function-49/AT: no targets is allowed in a draft', 'tA', t.save($$'[]'$$),
  $$select count(*)::text from public.homework_targets where homework_id = t.id('hw_draft')$$, null, '1|0');
select t.xe('M-function-49/AT: a class, a section, a group and a student can be mixed, and a repeat counts once', 'tA',
  t.save($$jsonb_build_array(
    jsonb_build_object('class_id', t.id('class')), jsonb_build_object('class_id', t.id('class'), 'section_id', t.id('sa')),
    jsonb_build_object('group_id', t.id('g_tA')), jsonb_build_object('student_id', t.id('s2')), jsonb_build_object('student_id', t.id('s2')))$$),
  $$select count(*)::text from public.homework_targets where homework_id = t.id('hw_draft')$$, null, '1|4');
select t.xe('M-function-49/AT: without an id it makes a new draft that is hers', 'tA', t.save(t.one('student_id', 's1'), 'null'),
  $$select count(*)::text from public.homework h join public.homework_targets x on x.homework_id = h.id where h.title = 'Tap saved' and h.teacher_id = t.id('tA') and h.status = 'draft'$$,
  null, '1|1');

select t.x('M-function-49/AT: target_not_assigned for a student she no longer teaches', 'tA', t.save(t.one('student_id', 's6')), 'E:P0001:target_not_assigned');
select t.x('M-function-49/AT: ... for a student she never taught', 'tA', t.save(t.one('student_id', 's3')), 'E:P0001:target_not_assigned');
select t.x('M-function-49/AT: ... and the same for an id that doesn''t exist (M-homework_targets-06)', 'tA', t.save(t.one('student_id', 'nobody')), 'E:P0001:target_not_assigned');
select t.x('M-function-49/AT: ... a class with none of her students', 'tA', t.save(t.one('class_id', 'class2')), 'E:P0001:target_not_assigned');
select t.x('M-function-49/OT: ... another teacher''s group', 'tB', t.save(t.one('group_id', 'g_tA'), 'null'), 'E:P0001:target_not_assigned');
select t.x('M-function-49/AT: one bad target among good ones refuses the whole list', 'tA',
  t.save($$jsonb_build_array(jsonb_build_object('student_id', t.id('s1')), jsonb_build_object('student_id', t.id('s6')))$$), 'E:P0001:target_not_assigned');
select t.xe('M-function-49/AT: a refused save changes nothing: not the homework, nor its targets', 'tA',
  format($q$do $d$ begin perform 1 from (%s) x; exception when others then null; end $d$$q$, t.save(t.one('student_id', 's6'))), null,
  $$select (select md5(string_agg(x::text, ',' order by x::text)) from public.homework x) || (select md5(string_agg(x::text, ',' order by x::text)) from public.homework_targets x)$$, '0|same');

select t.x('M-function-49/AT: not_found for a subject she doesn''t teach', 'tA', t.save($$'[]'$$, subject => 'free'), 'E:P0001:not_found');
select t.x('M-function-49/AT: not_found for a subject she used to teach', 'tA', t.save($$'[]'$$, subject => 'sci'), 'E:P0001:not_found');
select t.x('M-function-49/AT: not_found for homework that doesn''t exist', 'tA', t.save($$'[]'$$, 'gen_random_uuid()'), 'E:P0001:not_found');
select t.x('M-function-49/AT: already_published for her published homework', 'tA', t.save($$'[]'$$, $$t.id('hw_pub')$$), 'E:P0001:already_published');
select t.x('M-function-49/OT: a teacher who is only responsible for a copy gets not_found', 'tNew', t.save($$'[]'$$, $$t.id('hw_pub')$$), 'E:P0001:not_found');
select * from t.deny('M-function-49', t.save($$'[]'$$), 'AD OT OS XS SU AN');
select * from t.deny('M-function-49', t.save($$'[]'$$, 'null'), 'AD OS XS SU AN');

-- ===== M-function-50 count_homework_audience ====================================================
-- Called in "from": the wrapper only counts rows, and Postgres skips a stable function whose value nobody uses.
select t.x('M-function-50/AT: counts each active student once: s1, s2 and st_temp', 'tA', $$select 1 where public.count_homework_audience(t.id('hw_draft')) = 3$$, '1');
select t.setup($$delete from public.homework_targets where id = t.id('tg_d_s6')$$);
select t.setup($$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft')$$);
select t.x('M-function-50/AT: the count is the number that publishing then reaches', 'tA',
  $$select 1 where public.count_homework_audience(t.id('hw_draft')) = public.publish_homework(t.id('hw_draft'))$$, '1');
select t.setup($$delete from public.homework_targets where homework_id = t.id('hw_draft')$$);
select t.x('M-function-50/AT: none without targets', 'tA', $$select 1 where public.count_homework_audience(t.id('hw_draft')) = 0$$, '1');
select t.x('M-function-50/AT: not_found for published homework', 'tA', $$select * from public.count_homework_audience(t.id('hw_pub'))$$, 'E:P0001:not_found');
select t.x('M-function-50/AT: not_found for homework that doesn''t exist', 'tA', $$select * from public.count_homework_audience(gen_random_uuid())$$, 'E:P0001:not_found');
select * from t.deny('M-function-50', $$select * from public.count_homework_audience(t.id('hw_draft'))$$, 'AD OT OS XS SU AN');

-- The list behind it takes a teacher's id, so nobody may call it (M-function-45).
select t.x('M-function-50/AT: the list of students behind the count can''t be called', 'tA', $$select * from private.homework_audience(t.id('hw_draft'), t.id('tA'))$$, 'E:42501');

select * from finish();
rollback;
