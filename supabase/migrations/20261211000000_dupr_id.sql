-- DUPR ID của học viên: điểm DUPR tự cập nhật thay vì gõ tay.
--   1. students.dupr_id (mỗi trung tâm một ID một học viên), leads.dupr_id (form đăng ký học thử điền được);
--      học viên tạo từ nhu cầu tự nhận DUPR ID của nhu cầu đó.
--   2. Học viên đã liên kết NexusZone: máy chủ NexusZone gửi DUPR ID trong hồ sơ Play (nz_set_dupr_id).
--   3. Điểm theo DUPR ID từ NexusZone: điểm mới nhất NexusZone biết (file club DUPR các CLB đưa lên Play) về đây qua
--      nz_dupr_apply; nz_dupr_ids cho máy chủ biết trung tâm của một người trong đội ngũ đang có những ID nào.
--   4. File thành viên club DUPR của chính trung tâm: import_dupr_roster lưu vào dupr_roster rồi cập nhật học viên
--      cùng ID. Nhập DUPR ID mới cho học viên mà file đã có ID đó thì lấy điểm ngay.
-- Điểm đôi (doubles) là "DUPR hiện tại" của học viên; "DUPR đầu vào" chỉ điền khi còn trống.
-- dupr_rated_at = thời điểm của điểm lấy từ file DUPR; điểm cũ hơn không đè điểm mới hơn. DUPR theo tài khoản
-- (nz_set_dupr, có từ 20261130) không đổi thời điểm này, nên điểm file DUPR mới hơn vẫn đè được.
-- Máy chủ NexusZone (pickleball-manager): backend/src/services/academyLink.js — đổi tham số các hàm nz_* ở đây thì sửa cả bên đó.

alter table public.students add column if not exists dupr_id text;
alter table public.students add column if not exists dupr_rated_at timestamptz;
alter table public.students drop constraint if exists students_dupr_id_check;
alter table public.students add constraint students_dupr_id_check check (dupr_id is null or dupr_id ~ '^[A-Z0-9]{4,10}$');
create unique index if not exists students_coach_dupr_id on public.students (coach_id, dupr_id) where dupr_id is not null;
create index if not exists students_dupr_id on public.students (dupr_id) where dupr_id is not null;

alter table public.leads add column if not exists dupr_id text;

-- "yn9n0g " -> "YN9N0G"; không đúng dạng -> null.
create or replace function public.clean_dupr_id(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when v ~ '^[A-Z0-9]{4,10}$' then v end
  from (select upper(regexp_replace(coalesce(p, ''), '\s', '', 'g')) as v) x;
$$;

-- File thành viên club DUPR của trung tâm (lần nhập gần nhất của mỗi ID).
create table if not exists public.dupr_roster (
  coach_id uuid not null references public.coaches (id) on delete cascade,
  dupr_id text not null check (dupr_id ~ '^[A-Z0-9]{4,10}$'),
  name text,
  doubles numeric(5, 3),
  doubles_rel int,
  singles numeric(5, 3),
  singles_rel int,
  imported_at timestamptz not null default now(),
  primary key (coach_id, dupr_id)
);
alter table public.dupr_roster enable row level security;
revoke all on public.dupr_roster from anon, authenticated;
grant select on public.dupr_roster to authenticated;
drop policy if exists "Quản lý xem file DUPR" on public.dupr_roster;
create policy "Quản lý xem file DUPR" on public.dupr_roster for select to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly']));

-- Chuẩn hoá DUPR ID; học viên mới từ nhu cầu nhận ID của nhu cầu; ID mới có trong file DUPR thì lấy điểm luôn.
create or replace function public.students_dupr_fill()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.dupr_roster;
begin
  if tg_op = 'INSERT' and new.dupr_id is null and new.lead_id is not null then
    select l.dupr_id into new.dupr_id from public.leads l where l.id = new.lead_id;
  end if;
  if new.dupr_id is not null then
    if trim(new.dupr_id) = '' then
      new.dupr_id := null;
    else
      new.dupr_id := coalesce(public.clean_dupr_id(new.dupr_id), new.dupr_id); -- sai dạng: ràng buộc kiểm tra báo lỗi
    end if;
  end if;
  if new.dupr_id is not null and (tg_op = 'INSERT' or new.dupr_id is distinct from old.dupr_id) then
    select * into r from public.dupr_roster d where d.coach_id = new.coach_id and d.dupr_id = new.dupr_id;
    if r.doubles between 1 and 8 then
      new.dupr_current := round(r.doubles, 2);
      new.dupr_start := coalesce(new.dupr_start, round(r.doubles, 2));
      new.dupr_rated_at := r.imported_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists students_dupr_fill on public.students;
create trigger students_dupr_fill before insert or update of dupr_id on public.students
  for each row execute function public.students_dupr_fill();

-- Form đăng ký học: thêm DUPR ID (không bắt buộc; sai dạng thì bỏ qua, form web đã kiểm tra trước).
create or replace function public.submit_lead(p_coach_slug text, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
  v_id uuid;
  v_course uuid;
  v_hint text;
  v_phone text := regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9]', '', 'g');
begin
  select id into v_coach from public.coaches where slug = p_coach_slug and accepting_students;
  if v_coach is null then
    raise exception 'coach_not_found' using errcode = 'P0002';
  end if;

  if (select count(*) from public.leads
      where coach_id = v_coach and phone = v_phone and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.leads
      where coach_id = v_coach and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select c.id into v_course from public.courses c
    where c.coach_id = v_coach and c.id::text = p ->> 'course_id';

  insert into public.leads (
    coach_id, full_name, gender, birth_year, phone, for_whom,
    played_sports, sports, pickleball_duration, dupr, dupr_id, self_level,
    course_id, interests, goal, formats, styles, area, availability, budget, source, note
  ) values (
    v_coach,
    trim(p ->> 'full_name'),
    nullif(p ->> 'gender', ''),
    nullif(p ->> 'birth_year', '')::int,
    v_phone,
    nullif(p ->> 'for_whom', ''),
    (p ->> 'played_sports')::boolean,
    coalesce(array(select jsonb_array_elements_text(p -> 'sports')), '{}'),
    nullif(p ->> 'pickleball_duration', ''),
    nullif(p ->> 'dupr', ''),
    public.clean_dupr_id(p ->> 'dupr_id'),
    nullif(p ->> 'self_level', ''),
    v_course,
    coalesce(array(select jsonb_array_elements_text(p -> 'interests')), '{}'),
    nullif(p ->> 'goal', ''),
    coalesce(array(select jsonb_array_elements_text(p -> 'formats')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p -> 'styles')), '{}'),
    nullif(p ->> 'area', ''),
    coalesce(p -> 'availability', '{}'),
    nullif(p ->> 'budget', ''),
    nullif(p ->> 'source', ''),
    nullif(p ->> 'note', '')
  )
  returning id into v_id;

  select 'Gợi ý: ' || oc.title || coalesce(', ' || oc.schedule_text, '') || ', còn ' || oc.seats_left || ' chỗ'
    into v_hint
    from public.list_open_classes(v_coach) oc
    where coalesce(oc.seats_left, 1) > 0 and oc.seats_left is not null
      and (v_course is null or oc.course_id = v_course)
    limit 1;
  if v_hint is not null then
    insert into public.lead_notes (coach_id, lead_id, author_id, body, kind)
    values (v_coach, v_id, null, v_hint, 'he-thong');
  end if;

  return v_id;
end;
$$;

-- Quản lý đào tạo nhập file thành viên club DUPR (đã đọc ở web thành mảng
-- [{dupr_id, name, doubles, doubles_rel, singles, singles_rel}]). Trả số dòng và số học viên được cập nhật.
create or replace function public.import_dupr_roster(p_coach uuid, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_rows int;
  v_updated int;
  v_matched int;
begin
  if not public.has_any_role(p_coach, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'empty_file' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_rows) > 5000 then
    raise exception 'too_many_rows' using errcode = 'P0001';
  end if;

  with src as (
    select distinct on (public.clean_dupr_id(x ->> 'dupr_id'))
      public.clean_dupr_id(x ->> 'dupr_id') as dupr_id,
      nullif(left(trim(x ->> 'name'), 120), '') as name,
      case when x ->> 'doubles' ~ '^[0-9]+(\.[0-9]+)?$' and (x ->> 'doubles')::numeric between 1 and 8 then round((x ->> 'doubles')::numeric, 3) end as doubles,
      case when x ->> 'doubles_rel' ~ '^[0-9]{1,3}$' and (x ->> 'doubles_rel')::int <= 100 then (x ->> 'doubles_rel')::int end as doubles_rel,
      case when x ->> 'singles' ~ '^[0-9]+(\.[0-9]+)?$' and (x ->> 'singles')::numeric between 1 and 8 then round((x ->> 'singles')::numeric, 3) end as singles,
      case when x ->> 'singles_rel' ~ '^[0-9]{1,3}$' and (x ->> 'singles_rel')::int <= 100 then (x ->> 'singles_rel')::int end as singles_rel
    from jsonb_array_elements(p_rows) x
    where public.clean_dupr_id(x ->> 'dupr_id') is not null
    order by public.clean_dupr_id(x ->> 'dupr_id')
  )
  insert into public.dupr_roster as d (coach_id, dupr_id, name, doubles, doubles_rel, singles, singles_rel, imported_at)
  select p_coach, dupr_id, name, doubles, doubles_rel, singles, singles_rel, v_now from src
  on conflict (coach_id, dupr_id) do update
    set name = excluded.name, doubles = excluded.doubles, doubles_rel = excluded.doubles_rel,
        singles = excluded.singles, singles_rel = excluded.singles_rel, imported_at = excluded.imported_at;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'no_dupr_id' using errcode = 'P0001';
  end if;

  select count(*) into v_matched
    from public.students s join public.dupr_roster d on d.coach_id = s.coach_id and d.dupr_id = s.dupr_id
    where s.coach_id = p_coach and d.imported_at = v_now;

  update public.students s
    set dupr_current = round(d.doubles, 2),
        dupr_start = coalesce(s.dupr_start, round(d.doubles, 2)),
        dupr_rated_at = v_now
    from public.dupr_roster d
    where d.coach_id = p_coach and s.coach_id = p_coach and s.dupr_id = d.dupr_id
      and d.imported_at = v_now and d.doubles is not null;
  get diagnostics v_updated = row_count;

  return jsonb_build_object('rows', v_rows, 'matched', v_matched, 'updated', v_updated);
end;
$$;
revoke all on function public.import_dupr_roster(uuid, jsonb) from public, anon;
grant execute on function public.import_dupr_roster(uuid, jsonb) to authenticated;

-- Máy chủ NexusZone: điểm mới nhất theo DUPR ID [{dupr_id, doubles, at}] → học viên cùng ID ở mọi trung tâm
-- (điểm DUPR là của người chơi, ở đâu cũng như nhau). Chỉ đè khi điểm gửi sang mới hơn điểm đang có.
create or replace function public.nz_dupr_apply(p_items jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if jsonb_typeof(p_items) <> 'array' then
    return 0;
  end if;
  with items as (
    select distinct on (id) id, d, at
    from (
      select public.clean_dupr_id(x ->> 'dupr_id') as id,
             round((x ->> 'doubles')::numeric, 2) as d,
             least(coalesce(nullif(x ->> 'at', '')::timestamptz, now()), now()) as at
      from jsonb_array_elements(p_items) x
      where x ->> 'doubles' ~ '^[0-9]+(\.[0-9]+)?$'
    ) y
    where id is not null and d between 1 and 8
    order by id, at desc
  )
  update public.students s
    set dupr_current = i.d, dupr_start = coalesce(s.dupr_start, i.d), dupr_rated_at = i.at
    from items i
    where s.dupr_id = i.id and (s.dupr_rated_at is null or s.dupr_rated_at < i.at);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Máy chủ NexusZone: DUPR ID học viên của các trung tâm mà tài khoản web này (người trong đội ngũ quản lý) phụ trách.
create or replace function public.nz_dupr_ids(p_user uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct s.dupr_id
  from public.students s
  join public.coach_members m on m.coach_id = s.coach_id
  where m.user_id = p_user and m.roles && array['chu', 'quan-ly'] and s.dupr_id is not null;
$$;

-- Máy chủ NexusZone: DUPR ID trong hồ sơ Play của người chơi → các hồ sơ học viên đã liên kết với họ.
-- ID trống thì giữ ID trung tâm đã nhập; ID đã thuộc học viên khác cùng trung tâm thì bỏ qua.
create or replace function public.nz_set_dupr_id(p_user uuid, p_dupr_id text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := public.clean_dupr_id(p_dupr_id);
  n int;
begin
  if p_user is null or v is null then
    return 0;
  end if;
  update public.students s set dupr_id = v
    where s.nz_user_id = p_user and s.dupr_id is distinct from v
      and not exists (select 1 from public.students o where o.coach_id = s.coach_id and o.dupr_id = v and o.id <> s.id);
  get diagnostics n = row_count;
  return n;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.nz_dupr_apply(jsonb)', 'public.nz_dupr_ids(uuid)', 'public.nz_set_dupr_id(uuid, text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
revoke all on function public.students_dupr_fill() from public, anon, authenticated;
