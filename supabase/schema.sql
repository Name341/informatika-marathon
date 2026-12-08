-- Run once in a new Supabase project via the SQL editor.
create table public.users (id text primary key, name text not null, email text not null unique, role text not null check(role in ('teacher','student')));
create table public.sessions (token_hash text primary key, user_id text not null references public.users(id) on delete cascade, expires bigint not null);
create table public.login_attempts (ip_hash text not null, created_at bigint not null);
create index on public.login_attempts(ip_hash,created_at);
create table public.classes (id text primary key, teacher_id text not null references public.users(id), name text not null, code text not null unique);
create table public.class_members (class_id text not null references public.classes(id), student_id text not null references public.users(id), primary key(class_id,student_id));
create table public.marathons (id text primary key, teacher_id text not null references public.users(id), title text not null, description text not null, code text not null unique, created_at bigint not null);
create table public.marathon_members (marathon_id text not null references public.marathons(id), student_id text not null references public.users(id), primary key(marathon_id,student_id));
create table public.tasks (id text primary key, marathon_id text not null references public.marathons(id), title text not null, answer text not null, position integer not null, unique(marathon_id,position));
create table public.files (id text primary key, task_id text not null references public.tasks(id), name text not null, mime text not null, kind text not null check(kind in ('image','file')));
create table public.attempts (id text primary key, task_id text not null references public.tasks(id), student_id text not null references public.users(id), answer text not null, status text not null check(status in ('correct','incorrect','gave_up','unknown')), created_at bigint not null);
create index on public.attempts(student_id,task_id);
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.login_attempts enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.marathons enable row level security;
alter table public.marathon_members enable row level security;
alter table public.tasks enable row level security;
alter table public.files enable row level security;
alter table public.attempts enable row level security;
-- No policies: browsers cannot read or write tables directly. The Edge Function uses the service role and checks each request.
insert into storage.buckets(id,name,public) values('marathon-files','marathon-files',false) on conflict(id) do nothing;
create or replace function public.record_attempt(p_student text,p_mid text,p_task text,p_answer text,p_id text,p_time bigint)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare t public.tasks; current_id text; next_id text; outcome text;
begin
  perform 1 from public.users where id=p_student and role='student' for update;
  if not found or not exists(select 1 from public.marathon_members where marathon_id=p_mid and student_id=p_student) then raise exception 'FORBIDDEN'; end if;
  select * into t from public.tasks where id=p_task and marathon_id=p_mid;
  if not found then raise exception 'NOT_FOUND'; end if;
  select x.id into current_id from public.tasks x where x.marathon_id=p_mid and not exists(select 1 from public.attempts a where a.task_id=x.id and a.student_id=p_student and a.status='correct') order by x.position limit 1;
  if current_id is distinct from p_task then raise exception 'NOT_CURRENT'; end if;
  outcome := case when lower(p_answer)='сдаюсь' then 'gave_up' when lower(p_answer)='не знаю' then 'unknown' when p_answer=trim(t.answer) then 'correct' else 'incorrect' end;
  insert into public.attempts values(p_id,p_task,p_student,p_answer,outcome,p_time);
  select x.id into next_id from public.tasks x where x.marathon_id=p_mid and not exists(select 1 from public.attempts a where a.task_id=x.id and a.student_id=p_student and a.status='correct') order by x.position limit 1;
  return jsonb_build_object('status',outcome,'currentTaskId',next_id);
end $$;
revoke all on function public.record_attempt(text,text,text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.record_attempt(text,text,text,text,text,bigint) to service_role;
create or replace function public.add_task(p_teacher text,p_mid text,p_task text,p_title text,p_answer text,p_files jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare n integer; f jsonb;
begin
  perform 1 from public.marathons where id=p_mid and teacher_id=p_teacher for update;
  if not found then raise exception 'FORBIDDEN'; end if;
  select coalesce(max(position),0)+1 into n from public.tasks where marathon_id=p_mid;
  insert into public.tasks values(p_task,p_mid,p_title,p_answer,n);
  for f in select * from jsonb_array_elements(p_files) loop
    insert into public.files values(f->>'id',p_task,f->>'name',f->>'mime',f->>'kind');
  end loop;
  return jsonb_build_object('id',p_task,'title',p_title,'position',n);
end $$;
revoke all on function public.add_task(text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.add_task(text,text,text,text,text,jsonb) to service_role;

