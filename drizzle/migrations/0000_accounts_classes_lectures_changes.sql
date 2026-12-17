create type public.class_role as enum ('owner', 'admin', 'member');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  join_code text not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.class_role not null default 'member',
  admin_requested boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_members_user_idx on public.class_members (user_id, class_id);

create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 1 and 60),
  teacher text not null default '' check (char_length(teacher) <= 60),
  room text not null default '' check (char_length(room) <= 30),
  day smallint not null check (day between 0 and 6),
  start_time time not null,
  end_time time not null,
  color text not null default 'blue' check (color in ('violet', 'amber', 'blue', 'rose', 'teal')),
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (id, class_id)
);
create index lectures_class_idx on public.lectures (class_id, day, start_time);

create table public.lecture_changes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  lecture_id uuid not null,
  change_date date not null,
  kind text not null check (kind in ('cancelled', 'rescheduled', 'substituted')),
  new_start_time time,
  new_end_time time,
  new_room text check (new_room is null or char_length(new_room) <= 30),
  new_teacher text check (new_teacher is null or char_length(new_teacher) <= 60),
  created_at timestamptz not null default now(),
  foreign key (lecture_id, class_id) references public.lectures(id, class_id) on delete cascade,
  unique (lecture_id, change_date),
  check (new_start_time is null or new_end_time is null or new_end_time > new_start_time)
);
create index lecture_changes_class_idx on public.lecture_changes (class_id, change_date);

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index holidays_class_idx on public.holidays (class_id, start_date);

grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.classes to authenticated;
grant update (name) on public.classes to authenticated;
grant select, delete on public.class_members to authenticated;
grant select, insert, update, delete on public.lectures, public.lecture_changes, public.holidays to authenticated;
grant all on public.profiles, public.classes, public.class_members, public.lectures, public.lecture_changes, public.holidays to service_role;

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.lectures enable row level security;
alter table public.lecture_changes enable row level security;
alter table public.holidays enable row level security;

create function public.user_class_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.class_members where user_id = auth.uid()
$$;
create function public.user_editable_class_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.class_members where user_id = auth.uid() and role in ('owner', 'admin')
$$;
create function public.user_owned_class_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.class_members where user_id = auth.uid() and role = 'owner'
$$;
create function public.classmate_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select user_id from public.class_members
  where class_id in (select class_id from public.class_members where user_id = auth.uid())
$$;

create policy "Read own and classmates' profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select public.classmate_ids()));
create policy "Create own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Members read their classes" on public.classes for select to authenticated
  using (id in (select public.user_class_ids()));
create policy "Creator renames the class" on public.classes for update to authenticated
  using (id in (select public.user_owned_class_ids()))
  with check (id in (select public.user_owned_class_ids()));
create policy "Creator deletes the class" on public.classes for delete to authenticated
  using (id in (select public.user_owned_class_ids()));

create policy "Members see who is in their classes" on public.class_members for select to authenticated
  using (class_id in (select public.user_class_ids()));
create policy "Members leave, creator removes others" on public.class_members for delete to authenticated
  using (
    (user_id = (select auth.uid()) and role <> 'owner')
    or (class_id in (select public.user_owned_class_ids()) and user_id <> (select auth.uid()))
  );

create policy "Members read lectures" on public.lectures for select to authenticated
  using (class_id in (select public.user_class_ids()));
create policy "Editors add lectures" on public.lectures for insert to authenticated
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors change lectures" on public.lectures for update to authenticated
  using (class_id in (select public.user_editable_class_ids()))
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors delete lectures" on public.lectures for delete to authenticated
  using (class_id in (select public.user_editable_class_ids()));

create policy "Members read lecture changes" on public.lecture_changes for select to authenticated
  using (class_id in (select public.user_class_ids()));
create policy "Editors add lecture changes" on public.lecture_changes for insert to authenticated
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors change lecture changes" on public.lecture_changes for update to authenticated
  using (class_id in (select public.user_editable_class_ids()))
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors delete lecture changes" on public.lecture_changes for delete to authenticated
  using (class_id in (select public.user_editable_class_ids()));

create policy "Members read holidays" on public.holidays for select to authenticated
  using (class_id in (select public.user_class_ids()));
create policy "Editors add holidays" on public.holidays for insert to authenticated
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors change holidays" on public.holidays for update to authenticated
  using (class_id in (select public.user_editable_class_ids()))
  with check (class_id in (select public.user_editable_class_ids()));
create policy "Editors delete holidays" on public.holidays for delete to authenticated
  using (class_id in (select public.user_editable_class_ids()));

create function public.create_class(_name text) returns public.classes
language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _row public.classes;
  _code text;
  _alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  if char_length(btrim(coalesce(_name, ''))) not between 1 and 60 then
    raise exception 'Class name must be 1 to 60 characters';
  end if;
  insert into public.profiles (id) values (_uid) on conflict (id) do nothing;
  loop
    select string_agg(substr(_alphabet, 1 + floor(random() * 32)::int, 1), '')
      into _code from generate_series(1, 6);
    begin
      insert into public.classes (name, join_code, created_by)
        values (btrim(_name), _code, _uid) returning * into _row;
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;
  insert into public.class_members (class_id, user_id, role) values (_row.id, _uid, 'owner');
  return _row;
end $$;

create function public.join_class(_code text) returns public.classes
language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _row public.classes;
begin
  if _uid is null then raise exception 'Not signed in'; end if;
  select * into _row from public.classes where join_code = upper(btrim(coalesce(_code, '')));
  if not found then raise exception 'No class found for that code'; end if;
  insert into public.profiles (id) values (_uid) on conflict (id) do nothing;
  insert into public.class_members (class_id, user_id) values (_row.id, _uid)
    on conflict (class_id, user_id) do nothing;
  return _row;
end $$;

create function public.request_admin(_class_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.class_members set admin_requested = true
    where class_id = _class_id and user_id = auth.uid() and role = 'member';
end $$;

create function public.set_member_role(_class_id uuid, _user_id uuid, _role public.class_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.class_members
    where class_id = _class_id and user_id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Only the class creator can change who can edit';
  end if;
  if _role not in ('admin', 'member') or _user_id = auth.uid() then
    raise exception 'That change is not allowed';
  end if;
  update public.class_members set role = _role, admin_requested = false
    where class_id = _class_id and user_id = _user_id and role <> 'owner';
end $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.user_class_ids(), public.user_editable_class_ids(), public.user_owned_class_ids(), public.classmate_ids(), public.create_class(text), public.join_class(text), public.request_admin(uuid), public.set_member_role(uuid, uuid, public.class_role) from public, anon;
grant execute on function public.user_class_ids(), public.user_editable_class_ids(), public.user_owned_class_ids(), public.classmate_ids(), public.create_class(text), public.join_class(text), public.request_admin(uuid), public.set_member_role(uuid, uuid, public.class_role) to authenticated, service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;