-- =====================================================================
--  منظومة المجلس (المجلس الملّي) — قاعدة البيانات الكاملة
--  Supabase / PostgreSQL
--  شغّل الملف ده مرة واحدة من SQL Editor في مشروع Supabase جديد.
--
--  قواعد الخصوصية المطبّقة هنا (من جوه قاعدة البيانات نفسها):
--   • كل أب كاهن يشوف الحالات اللي هو مضاف عليها فقط.
--   • الحالة ممكن تتشارك بين أكتر من أب، بشرط يكونوا أعضاء في نفس المجلس.
--   • أي أب من بره المجلس مايقدرش يشوف أو يتضاف على حالة.
--   • لو الأب اتشال من المجلس أو اتوقف حسابه، بيفقد الوصول فوراً.
--   • السوبر أدمن يدير المجالس والآباء والإعدادات، ويشوف ويعدّل كل الحالات
--     في كل المجالس، ويشوف سجل الدخول على الملفات.
--     (الملاحظات «الخاصة» بتفضل لصاحبها بس.)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1) الجداول
-- ---------------------------------------------------------------------

-- الآباء والمستخدمين
create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  username        text not null unique,
  full_name       text not null,
  title           text not null default 'القس',      -- القمص / القس / الأنبا ...
  phone           text,
  church          text,                               -- كنيسة الخدمة
  is_super_admin  boolean not null default false,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

-- إعدادات التطبيق (صف واحد)
create table if not exists public.app_settings (
  id                 int primary key default 1 check (id = 1),
  app_name           text not null default 'منظومة المجلس',
  app_subtitle       text not null default '(المجلس الملّي)',
  credit             text not null default 'Created by Andria Fransis',
  auto_lock_minutes  int  not null default 5 check (auto_lock_minutes between 1 and 120),
  updated_at         timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

-- المجالس (مثلاً: مجلس إيبارشية عين شمس)
create table if not exists public.councils (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  diocese      text,          -- الإيبارشية / القطاع
  location     text,          -- مكان انعقاد المجلس
  meeting_day  text,          -- يوم الانعقاد
  notes        text,
  is_active    boolean not null default true,
  case_seq     int not null default 0,   -- عدّاد أرقام الملفات داخل المجلس
  created_at   timestamptz not null default now()
);

-- أعضاء المجلس من الآباء
create table if not exists public.council_members (
  council_id  uuid not null references public.councils(id) on delete cascade,
  priest_id   uuid not null references public.profiles(id) on delete cascade,
  role        text not null default 'member' check (role in ('member','head')),
  is_active   boolean not null default true,
  joined_at   timestamptz not null default now(),
  primary key (council_id, priest_id)
);

-- مراحل الحالة (السوبر أدمن يضيف ويعدّل)
create table if not exists public.case_stages (
  id         smallserial primary key,
  name       text not null unique,
  color      text not null default '#7a2335',
  sort       int  not null default 0,
  is_closed  boolean not null default false,   -- مرحلة نهائية (الملف يتقفل)
  is_active  boolean not null default true
);

-- أنواع المشاكل / موضوعات الخلاف (السوبر أدمن يضيف ويعدّل)
create table if not exists public.problem_types (
  id         smallserial primary key,
  name       text not null unique,
  sort       int  not null default 0,
  is_active  boolean not null default true
);

-- ملف الحالة
create table if not exists public.cases (
  id                 uuid primary key default gen_random_uuid(),
  council_id         uuid not null references public.councils(id) on delete restrict,
  case_no            int  not null,
  title              text,                       -- اسم مختصر للملف (اختياري)
  stage_id           smallint references public.case_stages(id),
  priority           text not null default 'normal' check (priority in ('normal','urgent','very_urgent')),
  problem_type_ids   smallint[] not null default '{}',
  summary            text,                       -- وصف المشكلة / موضوع الخلاف
  husband_demands    text,                       -- طلبات / وجهة نظر الزوج
  wife_demands       text,                       -- طلبات / وجهة نظر الزوجة
  marriage_date      date,
  marriage_church    text,
  marriage_priest    text,
  separated          boolean not null default false,
  separation_date    date,
  living_situation   text,                       -- الوضع الحالي للسكن
  previous_attempts  text,                       -- محاولات صلح سابقة
  source             text,                       -- الحالة وصلت إزاي
  referred_by        text,                       -- محوّلة من (أب/كنيسة)
  next_step          text,                       -- الخطوة الجاية
  next_step_date     date,
  outcome            text,                       -- النتيجة النهائية
  closed_at          timestamptz,
  created_by         uuid references public.profiles(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (council_id, case_no)
);

-- الزوج والزوجة
create table if not exists public.case_parties (
  id                       uuid primary key default gen_random_uuid(),
  case_id                  uuid not null references public.cases(id) on delete cascade,
  side                     text not null check (side in ('husband','wife')),
  full_name                text,
  national_id              text,
  birth_date               date,
  phone                    text,
  phone2                   text,
  address                  text,
  job                      text,
  education                text,
  church                   text,
  confession_father        text,
  confession_father_phone  text,
  family_contact           text,     -- أقرب قريب للتواصل
  family_contact_phone     text,
  notes                    text,
  unique (case_id, side)
);

-- الأولاد
create table if not exists public.case_children (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references public.cases(id) on delete cascade,
  full_name   text not null,
  birth_date  date,
  gender      text check (gender in ('m','f')),
  lives_with  text,     -- مع الأب / مع الأم / ...
  school      text,
  notes       text,
  sort        int not null default 0
);

-- الآباء المسؤولين عن الحالة (ملف مزدوج بين 2 أو 3 كهنة)
create table if not exists public.case_priests (
  case_id     uuid not null references public.cases(id) on delete cascade,
  priest_id   uuid not null references public.profiles(id) on delete cascade,
  is_primary  boolean not null default false,
  added_by    uuid references public.profiles(id),
  added_at    timestamptz not null default now(),
  primary key (case_id, priest_id)
);

-- الجلسات والمقابلات
create table if not exists public.case_sessions (
  id            uuid primary key default gen_random_uuid(),
  case_id       uuid not null references public.cases(id) on delete cascade,
  session_date  timestamptz not null,
  status        text not null default 'planned' check (status in ('planned','done','cancelled')),
  session_type  text not null default 'joint' check (session_type in ('husband','wife','joint','families','other')),
  place         text,
  attendees     text,           -- مين حضر
  summary       text,           -- اتقال إيه
  decisions     text,           -- القرارات
  commitments   text,           -- التعهدات / المطلوب من كل طرف
  created_by    uuid references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ملاحظات (خاصة بالأب نفسه أو مشتركة مع آباء الحالة)
create table if not exists public.case_notes (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references public.cases(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) default auth.uid(),
  body        text not null,
  is_private  boolean not null default true,
  created_at  timestamptz not null default now()
);

-- المرفقات (الملفات نفسها في Storage bucket اسمه case-files)
create table if not exists public.case_attachments (
  id            uuid primary key default gen_random_uuid(),
  case_id       uuid not null references public.cases(id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null,
  mime          text,
  size          bigint,
  uploaded_by   uuid references public.profiles(id) default auth.uid(),
  created_at    timestamptz not null default now()
);

-- سجل أحداث الحالة (Timeline) — يظهر لآباء الحالة
create table if not exists public.case_activity (
  id          bigserial primary key,
  case_id     uuid not null references public.cases(id) on delete cascade,
  actor_id    uuid references public.profiles(id),
  kind        text not null,       -- created / edit / stage / session / priest_added / priest_removed / attachment
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- سجل الدخول على الملفات (مين فتح أي ملف وإمتى) — للسوبر أدمن
create table if not exists public.access_log (
  id          bigserial primary key,
  user_id     uuid references public.profiles(id) on delete set null,
  case_id     uuid references public.cases(id) on delete set null,
  council_id  uuid references public.councils(id) on delete set null,
  case_no     int,
  action      text not null check (action in ('view','print','download')),
  at          timestamptz not null default now()
);

create index if not exists idx_cases_council       on public.cases(council_id);
create index if not exists idx_case_priests_priest on public.case_priests(priest_id);
create index if not exists idx_sessions_case       on public.case_sessions(case_id);
create index if not exists idx_sessions_date       on public.case_sessions(session_date);
create index if not exists idx_activity_case       on public.case_activity(case_id, created_at desc);
create index if not exists idx_access_log_at       on public.access_log(at desc);
create index if not exists idx_members_priest      on public.council_members(priest_id);

-- ---------------------------------------------------------------------
-- 2) بيانات مبدئية (تتعدّل من شاشة السوبر أدمن)
-- ---------------------------------------------------------------------
insert into public.case_stages (name, color, sort, is_closed) values
  ('جديدة',               '#6b7280', 10, false),
  ('تحت الدراسة',          '#2563a8', 20, false),
  ('جلسات استماع',         '#8a5a1f', 30, false),
  ('جلسات صلح',            '#a0522d', 40, false),
  ('متابعة بعد الصلح',      '#4d7c55', 50, false),
  ('تم الصلح',             '#2f7d4a', 60, true),
  ('محوّلة لجهة أخرى',      '#6d4c8a', 70, true),
  ('مغلقة',                '#3f3f46', 80, true)
on conflict (name) do nothing;

insert into public.problem_types (name, sort) values
  ('خلافات مالية', 10), ('تدخّل الأهل', 20), ('هجر / ترك منزل الزوجية', 30),
  ('شك / عدم ثقة', 40), ('سوء معاملة', 50), ('إدمان', 60),
  ('عدم توافق', 70), ('مشاكل خاصة بالأولاد', 80), ('مشاكل سكن', 90),
  ('طلب انفصال', 100), ('أخرى', 999)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- 3) دوال الصلاحيات (security definer = تشتغل بصلاحية المالك وتتجاوز RLS
--    داخلياً، وده بيمنع أي تداخل/لفّ بين السياسات)
-- ---------------------------------------------------------------------

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and is_super_admin and is_active);
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active);
$$;

-- هل الأب ده عضو فعّال في المجلس ده؟
create or replace function public.priest_in_council(p_priest uuid, p_council uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from council_members cm
    join profiles p  on p.id = cm.priest_id
    join councils c  on c.id = cm.council_id
    where cm.priest_id = p_priest and cm.council_id = p_council
      and cm.is_active and p.is_active and c.is_active
  );
$$;

create or replace function public.is_council_member(p_council uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.priest_in_council(auth.uid(), p_council);
$$;

create or replace function public.is_council_head(p_council uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_council_member(p_council) and exists (
    select 1 from council_members
    where council_id = p_council and priest_id = auth.uid() and role = 'head' and is_active
  );
$$;

-- القاعدة الأساسية: مين يقدر يفتح الحالة؟
--  الأب المضاف على الحالة (وهو لسه عضو فعّال في نفس المجلس)
--  أو رئيس/مسؤول المجلس.
create or replace function public.can_access_case(p_case uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from cases c
    where c.id = p_case
      and (
        ( public.is_council_member(c.council_id)
          and exists (select 1 from case_priests cp
                      where cp.case_id = c.id and cp.priest_id = auth.uid()) )
        or public.is_council_head(c.council_id)
        or public.is_super_admin()
      )
  );
$$;

create or replace function public.is_case_primary(p_case uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from case_priests
                 where case_id = p_case and priest_id = auth.uid() and is_primary);
$$;

-- ---------------------------------------------------------------------
-- 4) Triggers
-- ---------------------------------------------------------------------

-- منع أي مستخدم عادي إنه يغيّر صلاحياته في profiles
create or replace function public.trg_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_super_admin() then
    if new.is_super_admin is distinct from old.is_super_admin
       or new.is_active  is distinct from old.is_active
       or new.username   is distinct from old.username
       or new.id         is distinct from old.id then
      raise exception 'غير مسموح بتعديل الصلاحيات';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.trg_profiles_guard();

-- تحديث updated_at
create or replace function public.trg_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists cases_touch on public.cases;
create trigger cases_touch before update on public.cases
  for each row execute function public.trg_touch();
drop trigger if exists sessions_touch on public.case_sessions;
create trigger sessions_touch before update on public.case_sessions
  for each row execute function public.trg_touch();

-- تسجيل أحداث الجلسات في الـ Timeline
create or replace function public.trg_session_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into case_activity(case_id, actor_id, kind, details)
    values (new.case_id, auth.uid(), 'session',
            jsonb_build_object('action','add','date',new.session_date,'status',new.status,'type',new.session_type));
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into case_activity(case_id, actor_id, kind, details)
    values (new.case_id, auth.uid(), 'session',
            jsonb_build_object('action','status','date',new.session_date,'status',new.status,'type',new.session_type));
  elsif tg_op = 'DELETE' then
    if exists (select 1 from cases where id = old.case_id) then
      insert into case_activity(case_id, actor_id, kind, details)
      values (old.case_id, auth.uid(), 'session',
              jsonb_build_object('action','delete','date',old.session_date,'type',old.session_type));
      update cases set updated_at = now() where id = old.case_id;
    end if;
    return old;
  end if;
  update cases set updated_at = now() where id = coalesce(new.case_id, old.case_id);
  return new;
end $$;
drop trigger if exists session_activity on public.case_sessions;
create trigger session_activity after insert or update or delete on public.case_sessions
  for each row execute function public.trg_session_activity();

-- تسجيل إضافة/إزالة أب من الحالة
create or replace function public.trg_priest_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into case_activity(case_id, actor_id, kind, details)
    values (new.case_id, auth.uid(), 'priest_added', jsonb_build_object('priest_id', new.priest_id));
    return new;
  else
    if exists (select 1 from cases where id = old.case_id) then
      insert into case_activity(case_id, actor_id, kind, details)
      values (old.case_id, auth.uid(), 'priest_removed', jsonb_build_object('priest_id', old.priest_id));
    end if;
    return old;
  end if;
end $$;
drop trigger if exists priest_activity on public.case_priests;
create trigger priest_activity after insert or delete on public.case_priests
  for each row execute function public.trg_priest_activity();

-- تسجيل المرفقات
create or replace function public.trg_attachment_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into case_activity(case_id, actor_id, kind, details)
    values (new.case_id, auth.uid(), 'attachment', jsonb_build_object('action','add','name',new.file_name));
    return new;
  else
    if exists (select 1 from cases where id = old.case_id) then
      insert into case_activity(case_id, actor_id, kind, details)
      values (old.case_id, auth.uid(), 'attachment', jsonb_build_object('action','delete','name',old.file_name));
    end if;
    return old;
  end if;
end $$;
drop trigger if exists attachment_activity on public.case_attachments;
create trigger attachment_activity after insert or delete on public.case_attachments
  for each row execute function public.trg_attachment_activity();

-- الأب المضاف على حالة لازم يكون عضو في نفس مجلس الحالة
create or replace function public.trg_case_priest_check()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_council uuid;
begin
  select council_id into v_council from cases where id = new.case_id;
  if not public.priest_in_council(new.priest_id, v_council) then
    raise exception 'الأب ده مش عضو في مجلس الحالة';
  end if;
  return new;
end $$;
drop trigger if exists case_priest_check on public.case_priests;
create trigger case_priest_check before insert on public.case_priests
  for each row execute function public.trg_case_priest_check();

-- ---------------------------------------------------------------------
-- 5) دوال يستدعيها التطبيق (RPC)
-- ---------------------------------------------------------------------

-- حفظ بيانات طرف (زوج/زوجة)
create or replace function public._save_party(p_case uuid, p_side text, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p is null or p = 'null'::jsonb then return; end if;
  insert into case_parties as cp (case_id, side, full_name, national_id, birth_date, phone, phone2,
      address, job, education, church, confession_father, confession_father_phone,
      family_contact, family_contact_phone, notes)
  values (p_case, p_side,
      nullif(trim(p->>'full_name'),''), nullif(trim(p->>'national_id'),''),
      nullif(p->>'birth_date','')::date, nullif(trim(p->>'phone'),''), nullif(trim(p->>'phone2'),''),
      nullif(trim(p->>'address'),''), nullif(trim(p->>'job'),''), nullif(trim(p->>'education'),''),
      nullif(trim(p->>'church'),''), nullif(trim(p->>'confession_father'),''),
      nullif(trim(p->>'confession_father_phone'),''), nullif(trim(p->>'family_contact'),''),
      nullif(trim(p->>'family_contact_phone'),''), nullif(trim(p->>'notes'),''))
  on conflict (case_id, side) do update set
      full_name = excluded.full_name, national_id = excluded.national_id,
      birth_date = excluded.birth_date, phone = excluded.phone, phone2 = excluded.phone2,
      address = excluded.address, job = excluded.job, education = excluded.education,
      church = excluded.church, confession_father = excluded.confession_father,
      confession_father_phone = excluded.confession_father_phone,
      family_contact = excluded.family_contact, family_contact_phone = excluded.family_contact_phone,
      notes = excluded.notes;
end $$;

-- استبدال قائمة الأولاد
create or replace function public._save_children(p_case uuid, p_children jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare ch jsonb; i int := 0;
begin
  if p_children is null or jsonb_typeof(p_children) <> 'array' then return; end if;
  delete from case_children where case_id = p_case;
  for ch in select * from jsonb_array_elements(p_children) loop
    if nullif(trim(ch->>'full_name'),'') is not null then
      i := i + 1;
      insert into case_children(case_id, full_name, birth_date, gender, lives_with, school, notes, sort)
      values (p_case, trim(ch->>'full_name'), nullif(ch->>'birth_date','')::date,
              nullif(ch->>'gender',''), nullif(trim(ch->>'lives_with'),''),
              nullif(trim(ch->>'school'),''), nullif(trim(ch->>'notes'),''), i);
    end if;
  end loop;
end $$;

-- تحويل مصفوفة JSON لأنواع المشاكل
create or replace function public._int_array(p jsonb)
returns smallint[] language sql immutable as $$
  select coalesce(array(select (x)::smallint from jsonb_array_elements_text(coalesce(p,'[]'::jsonb)) x), '{}');
$$;

-- إنشاء حالة جديدة (الأب المنشئ يتضاف أساسي تلقائياً)
create or replace function public.create_case(
  p_council uuid, p_case jsonb, p_husband jsonb, p_wife jsonb, p_children jsonb,
  p_co_priests uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_no int; v_stage smallint; pr uuid; v_admin boolean; v_first boolean := true;
begin
  v_admin := public.is_super_admin() and not public.is_council_member(p_council);
  if not public.is_council_member(p_council) and not v_admin then
    raise exception 'لازم تكون عضو في المجلس عشان تضيف حالة';
  end if;
  if v_admin and coalesce(array_length(p_co_priests,1),0) = 0 then
    raise exception 'اختار الأب المسؤول عن الحالة من آباء المجلس';
  end if;

  update councils set case_seq = case_seq + 1 where id = p_council returning case_seq into v_no;

  v_stage := nullif(p_case->>'stage_id','')::smallint;
  if v_stage is null then
    select id into v_stage from case_stages where is_active order by sort limit 1;
  end if;

  insert into cases (council_id, case_no, title, stage_id, priority, problem_type_ids, summary,
      husband_demands, wife_demands, marriage_date, marriage_church, marriage_priest,
      separated, separation_date, living_situation, previous_attempts, source, referred_by,
      next_step, next_step_date, created_by)
  values (p_council, v_no, nullif(trim(p_case->>'title'),''), v_stage,
      coalesce(nullif(p_case->>'priority',''),'normal'), public._int_array(p_case->'problem_type_ids'),
      nullif(trim(p_case->>'summary'),''), nullif(trim(p_case->>'husband_demands'),''),
      nullif(trim(p_case->>'wife_demands'),''), nullif(p_case->>'marriage_date','')::date,
      nullif(trim(p_case->>'marriage_church'),''), nullif(trim(p_case->>'marriage_priest'),''),
      coalesce((p_case->>'separated')::boolean,false), nullif(p_case->>'separation_date','')::date,
      nullif(trim(p_case->>'living_situation'),''), nullif(trim(p_case->>'previous_attempts'),''),
      nullif(trim(p_case->>'source'),''), nullif(trim(p_case->>'referred_by'),''),
      nullif(trim(p_case->>'next_step'),''), nullif(p_case->>'next_step_date','')::date, auth.uid())
  returning id into v_id;

  if not v_admin then
    insert into case_priests(case_id, priest_id, is_primary, added_by) values (v_id, auth.uid(), true, auth.uid());
    v_first := false;
  end if;
  -- السوبر أدمن: أول أب يختاره بيبقى المسؤول الأساسي
  foreach pr in array coalesce(p_co_priests,'{}') loop
    if pr <> auth.uid() or v_admin then
      insert into case_priests(case_id, priest_id, is_primary, added_by)
      values (v_id, pr, v_first, auth.uid()) on conflict do nothing;
      v_first := false;
    end if;
  end loop;

  perform public._save_party(v_id, 'husband', p_husband);
  perform public._save_party(v_id, 'wife', p_wife);
  perform public._save_children(v_id, p_children);

  insert into case_activity(case_id, actor_id, kind, details)
  values (v_id, auth.uid(), 'created', jsonb_build_object('case_no', v_no));
  return v_id;
end $$;

-- تعديل بيانات الحالة
create or replace function public.update_case(
  p_id uuid, p_case jsonb, p_husband jsonb, p_wife jsonb, p_children jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_access_case(p_id) then raise exception 'غير مسموح'; end if;
  update cases set
      title = nullif(trim(p_case->>'title'),''),
      priority = coalesce(nullif(p_case->>'priority',''),'normal'),
      problem_type_ids = public._int_array(p_case->'problem_type_ids'),
      summary = nullif(trim(p_case->>'summary'),''),
      husband_demands = nullif(trim(p_case->>'husband_demands'),''),
      wife_demands = nullif(trim(p_case->>'wife_demands'),''),
      marriage_date = nullif(p_case->>'marriage_date','')::date,
      marriage_church = nullif(trim(p_case->>'marriage_church'),''),
      marriage_priest = nullif(trim(p_case->>'marriage_priest'),''),
      separated = coalesce((p_case->>'separated')::boolean,false),
      separation_date = nullif(p_case->>'separation_date','')::date,
      living_situation = nullif(trim(p_case->>'living_situation'),''),
      previous_attempts = nullif(trim(p_case->>'previous_attempts'),''),
      source = nullif(trim(p_case->>'source'),''),
      referred_by = nullif(trim(p_case->>'referred_by'),''),
      next_step = nullif(trim(p_case->>'next_step'),''),
      next_step_date = nullif(p_case->>'next_step_date','')::date,
      outcome = nullif(trim(p_case->>'outcome'),'')
  where id = p_id;
  perform public._save_party(p_id, 'husband', p_husband);
  perform public._save_party(p_id, 'wife', p_wife);
  perform public._save_children(p_id, p_children);
  insert into case_activity(case_id, actor_id, kind) values (p_id, auth.uid(), 'edit');
end $$;

-- تغيير مرحلة الحالة (مع ملاحظة اختيارية)
create or replace function public.set_case_stage(p_id uuid, p_stage smallint, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_old smallint; v_closed boolean;
begin
  if not public.can_access_case(p_id) then raise exception 'غير مسموح'; end if;
  select stage_id into v_old from cases where id = p_id;
  select is_closed into v_closed from case_stages where id = p_stage;
  if v_closed is null then raise exception 'مرحلة غير موجودة'; end if;
  update cases set stage_id = p_stage,
                   closed_at = case when v_closed then coalesce(closed_at, now()) else null end
  where id = p_id;
  insert into case_activity(case_id, actor_id, kind, details)
  values (p_id, auth.uid(), 'stage',
          jsonb_build_object('from', v_old, 'to', p_stage, 'note', nullif(trim(p_note),'')));
end $$;

-- تحديث الخطوة الجاية بسرعة من الشاشة الرئيسية
create or replace function public.set_next_step(p_id uuid, p_step text, p_date date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_access_case(p_id) then raise exception 'غير مسموح'; end if;
  update cases set next_step = nullif(trim(p_step),''), next_step_date = p_date where id = p_id;
  insert into case_activity(case_id, actor_id, kind, details)
  values (p_id, auth.uid(), 'next_step', jsonb_build_object('step', p_step, 'date', p_date));
end $$;

-- نقل مسؤولية الملف الأساسية لأب تاني على نفس الحالة
create or replace function public.set_case_primary(p_id uuid, p_priest uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_council uuid;
begin
  select council_id into v_council from cases where id = p_id;
  if not (public.is_case_primary(p_id) or public.is_council_head(v_council) or public.is_super_admin()) then
    raise exception 'الأب المسؤول الأساسي أو رئيس المجلس فقط';
  end if;
  if not exists (select 1 from case_priests where case_id = p_id and priest_id = p_priest) then
    raise exception 'الأب ده مش مضاف على الحالة';
  end if;
  update case_priests set is_primary = (priest_id = p_priest) where case_id = p_id;
end $$;

-- آباء المجلس (عشان أختار مين أشاركه في الملف) — لأعضاء المجلس فقط
create or replace function public.council_priests(p_council uuid)
returns table (id uuid, title text, full_name text, role text)
language sql stable security definer set search_path = public as $$
  select p.id, p.title, p.full_name, cm.role
  from council_members cm join profiles p on p.id = cm.priest_id
  where cm.council_id = p_council and cm.is_active and p.is_active
    and (public.is_council_member(p_council) or public.is_super_admin())
  order by cm.role desc, p.full_name;
$$;

-- تسجيل فتح / طباعة / تحميل ملف
create or replace function public.log_case_access(p_case uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_access_case(p_case) then raise exception 'غير مسموح'; end if;
  insert into access_log(user_id, case_id, council_id, case_no, action)
  select auth.uid(), c.id, c.council_id, c.case_no, p_action from cases c where c.id = p_case;
end $$;

-- إحصائيات للسوبر أدمن (أرقام بس، من غير أسماء ولا تفاصيل)
create or replace function public.admin_council_stats()
returns table (council_id uuid, council_name text, stage_id smallint, stage_name text, cases_count bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'غير مسموح'; end if;
  return query
    select c.id, c.name, s.id, s.name, count(k.id)
    from councils c
    cross join case_stages s
    left join cases k on k.council_id = c.id and k.stage_id = s.id
    group by c.id, c.name, s.id, s.name, s.sort
    order by c.name, s.sort;
end $$;

-- سجل الدخول للسوبر أدمن مع أسماء الآباء والمجالس
create or replace function public.admin_access_log(p_limit int default 200)
returns table (id bigint, at timestamptz, action text, case_no int, council_name text,
               priest_title text, priest_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'غير مسموح'; end if;
  return query
    select l.id, l.at, l.action, l.case_no, c.name, p.title, p.full_name
    from access_log l
    left join councils c on c.id = l.council_id
    left join profiles p on p.id = l.user_id
    order by l.at desc
    limit least(greatest(p_limit,1), 1000);
end $$;

-- ---------------------------------------------------------------------
-- 5-ب) إدارة حسابات الآباء من جوه البرنامج (للسوبر أدمن فقط)
--      من غير Edge Functions ولا أي أدوات إضافية.
-- ---------------------------------------------------------------------
create or replace function public.admin_create_user(
  p_username text, p_password text, p_full_name text,
  p_title text default 'القس', p_phone text default null, p_church text default null)
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_user text; v_email text;
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  v_user := lower(trim(p_username));
  if v_user !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'اسم المستخدم لازم يكون حروف إنجليزي أو أرقام (3–30)';
  end if;
  if length(coalesce(p_password,'')) < 4 then raise exception 'كلمة السر 4 حروف أو أرقام على الأقل'; end if;
  if nullif(trim(p_full_name),'') is null then raise exception 'الاسم مطلوب'; end if;
  v_email := v_user || '@majlis.app';
  if exists (select 1 from public.profiles where username = v_user)
     or exists (select 1 from auth.users where email = v_email) then
    raise exception 'اسم المستخدم ده مستخدم قبل كده';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      crypt(p_password, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', trim(p_full_name)), now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now());

  insert into public.profiles (id, username, full_name, title, phone, church)
  values (v_id, v_user, trim(p_full_name), coalesce(nullif(p_title,''),'القس'),
          nullif(trim(p_phone),''), nullif(trim(p_church),''));
  return v_id;
end $$;

create or replace function public.admin_reset_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  if length(coalesce(p_password,'')) < 4 then raise exception 'كلمة السر 4 حروف أو أرقام على الأقل'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now()
  where id = p_user;
end $$;

create or replace function public.admin_set_active(p_user uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  if p_user = auth.uid() and not p_active then raise exception 'مينفعش توقف حسابك'; end if;
  update public.profiles set is_active = p_active where id = p_user;
  update auth.users set banned_until = case when p_active then null else 'infinity'::timestamptz end,
                        updated_at = now()
  where id = p_user;
end $$;

create or replace function public.admin_update_profile(
  p_user uuid, p_full_name text, p_title text, p_phone text, p_church text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  update public.profiles set full_name = coalesce(nullif(trim(p_full_name),''), full_name),
      title = coalesce(p_title, title), phone = nullif(trim(p_phone),''), church = nullif(trim(p_church),'')
  where id = p_user;
end $$;

-- ---------------------------------------------------------------------
-- 6) Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.app_settings      enable row level security;
alter table public.councils          enable row level security;
alter table public.council_members   enable row level security;
alter table public.case_stages       enable row level security;
alter table public.problem_types     enable row level security;
alter table public.cases             enable row level security;
alter table public.case_parties      enable row level security;
alter table public.case_children     enable row level security;
alter table public.case_priests      enable row level security;
alter table public.case_sessions     enable row level security;
alter table public.case_notes        enable row level security;
alter table public.case_attachments  enable row level security;
alter table public.case_activity     enable row level security;
alter table public.access_log        enable row level security;

-- profiles: نفسي + آباء مجالسي + السوبر أدمن يشوف الكل
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid() or public.is_super_admin()
  or exists (select 1 from council_members a join council_members b on a.council_id = b.council_id
             where a.priest_id = auth.uid() and a.is_active and b.priest_id = profiles.id)
);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_super_admin())
  with check (id = auth.uid() or public.is_super_admin());

-- app_settings: الكل يقرأ (الاسم بيظهر في شاشة الدخول)، السوبر أدمن بس يعدّل
drop policy if exists settings_select on public.app_settings;
create policy settings_select on public.app_settings for select to anon, authenticated using (true);
drop policy if exists settings_update on public.app_settings;
create policy settings_update on public.app_settings for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- councils
drop policy if exists councils_select on public.councils;
create policy councils_select on public.councils for select to authenticated
  using (public.is_super_admin() or public.is_council_member(id));
drop policy if exists councils_write on public.councils;
create policy councils_write on public.councils for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- council_members
drop policy if exists members_select on public.council_members;
create policy members_select on public.council_members for select to authenticated
  using (public.is_super_admin() or priest_id = auth.uid() or public.is_council_member(council_id));
drop policy if exists members_write on public.council_members;
create policy members_write on public.council_members for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- المراحل وأنواع المشاكل
drop policy if exists stages_select on public.case_stages;
create policy stages_select on public.case_stages for select to authenticated using (public.is_active_user());
drop policy if exists stages_write on public.case_stages;
create policy stages_write on public.case_stages for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
drop policy if exists ptypes_select on public.problem_types;
create policy ptypes_select on public.problem_types for select to authenticated using (public.is_active_user());
drop policy if exists ptypes_write on public.problem_types;
create policy ptypes_write on public.problem_types for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- cases: القراءة لآباء الحالة فقط. الإنشاء والتعديل من خلال الدوال فوق.
drop policy if exists cases_select on public.cases;
create policy cases_select on public.cases for select to authenticated using (public.can_access_case(id));
drop policy if exists cases_delete on public.cases;
create policy cases_delete on public.cases for delete to authenticated
  using (public.is_case_primary(id) or public.is_council_head(council_id) or public.is_super_admin());

-- الزوجين والأولاد: قراءة فقط مباشرة (الحفظ من خلال create_case / update_case)
drop policy if exists parties_select on public.case_parties;
create policy parties_select on public.case_parties for select to authenticated using (public.can_access_case(case_id));
drop policy if exists children_select on public.case_children;
create policy children_select on public.case_children for select to authenticated using (public.can_access_case(case_id));

-- الآباء على الحالة
drop policy if exists cpriests_select on public.case_priests;
create policy cpriests_select on public.case_priests for select to authenticated using (public.can_access_case(case_id));
drop policy if exists cpriests_insert on public.case_priests;
create policy cpriests_insert on public.case_priests for insert to authenticated
  with check (public.can_access_case(case_id) and is_primary = false and added_by = auth.uid());
drop policy if exists cpriests_delete on public.case_priests;
create policy cpriests_delete on public.case_priests for delete to authenticated
  using (is_primary = false and (
           public.is_case_primary(case_id)
           or priest_id = auth.uid()   -- الأب يقدر ينسحب من ملف هو مش مسؤوله الأساسي
           or public.is_super_admin()
           or exists (select 1 from cases c where c.id = case_id and public.is_council_head(c.council_id))));

-- الجلسات
drop policy if exists sessions_all on public.case_sessions;
create policy sessions_all on public.case_sessions for all to authenticated
  using (public.can_access_case(case_id)) with check (public.can_access_case(case_id));

-- الملاحظات: الخاصة لصاحبها فقط
drop policy if exists notes_select on public.case_notes;
create policy notes_select on public.case_notes for select to authenticated
  using (public.can_access_case(case_id) and (not is_private or author_id = auth.uid()));
drop policy if exists notes_insert on public.case_notes;
create policy notes_insert on public.case_notes for insert to authenticated
  with check (public.can_access_case(case_id) and author_id = auth.uid());
drop policy if exists notes_modify on public.case_notes;
create policy notes_modify on public.case_notes for update to authenticated
  using (author_id = auth.uid() and public.can_access_case(case_id))
  with check (author_id = auth.uid());
drop policy if exists notes_delete on public.case_notes;
create policy notes_delete on public.case_notes for delete to authenticated
  using (author_id = auth.uid());

-- المرفقات
drop policy if exists att_select on public.case_attachments;
create policy att_select on public.case_attachments for select to authenticated using (public.can_access_case(case_id));
drop policy if exists att_insert on public.case_attachments;
create policy att_insert on public.case_attachments for insert to authenticated
  with check (public.can_access_case(case_id) and uploaded_by = auth.uid());
drop policy if exists att_delete on public.case_attachments;
create policy att_delete on public.case_attachments for delete to authenticated
  using (public.can_access_case(case_id) and (uploaded_by = auth.uid() or public.is_case_primary(case_id) or public.is_super_admin()));

-- سجل أحداث الحالة: قراءة فقط لآباء الحالة
drop policy if exists activity_select on public.case_activity;
create policy activity_select on public.case_activity for select to authenticated using (public.can_access_case(case_id));

-- سجل الدخول: مفيش قراءة مباشرة (السوبر أدمن يقرأه من admin_access_log)
-- (مفيش policies = مقفول تماماً على المستخدمين)

-- ---------------------------------------------------------------------
-- 7) الصلاحيات العامة (Grants)
-- ---------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant select on public.app_settings to anon;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
-- الدوال الداخلية مش للاستدعاء المباشر
revoke execute on function public._save_party(uuid, text, jsonb)  from authenticated;
revoke execute on function public._save_children(uuid, jsonb)     from authenticated;

-- ---------------------------------------------------------------------
-- 8) تخزين المرفقات (Storage) — bucket خاص مقفول
--    المسار: {case_id}/{اسم الملف}
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('case-files', 'case-files', false)
on conflict (id) do nothing;

drop policy if exists "case files read"   on storage.objects;
drop policy if exists "case files upload" on storage.objects;
drop policy if exists "case files delete" on storage.objects;

create policy "case files read" on storage.objects for select to authenticated
  using (bucket_id = 'case-files'
         and public.can_access_case(((storage.foldername(name))[1])::uuid));
create policy "case files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'case-files'
              and public.can_access_case(((storage.foldername(name))[1])::uuid));
create policy "case files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'case-files'
         and public.can_access_case(((storage.foldername(name))[1])::uuid));

-- =====================================================================
-- بعد تشغيل الملف ده: شغّل ملف 02_super_admin.sql عشان تعمل حسابك
-- =====================================================================

-- =====================================================================
-- (مدمج) تحديث كلمات السر — نفس محتوى 03_update_passwords.sql
-- =====================================================================
-- =====================================================================
--  تحديث: إدارة كلمات السر باحتراف
--  شغّله مرة واحدة في SQL Editor (آمن لو اتشغّل أكتر من مرة)
--
--   • الأب يغيّر كلمة السر بنفسه (لازم يكتب القديمة الأول)
--   • «نسيت كلمة السر؟» من شاشة الدخول ← طلب بيوصل للسوبر أدمن
--   • لما السوبر أدمن يعمل حساب أو يعيد تعيين كلمة السر،
--     البرنامج بيجبر الأب يغيّرها أول ما يدخل
-- =====================================================================

alter table public.profiles     add column if not exists must_change_password boolean not null default false;
alter table public.app_settings add column if not exists support_phone text;

-- طلبات «نسيت كلمة السر»
create table if not exists public.password_requests (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','done','dismissed')),
  note        text,
  created_at  timestamptz not null default now(),
  handled_by  uuid references public.profiles(id),
  handled_at  timestamptz
);
create index if not exists idx_pwreq_status on public.password_requests(status, created_at desc);
alter table public.password_requests enable row level security;

drop policy if exists pwreq_admin on public.password_requests;
create policy pwreq_admin on public.password_requests for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
grant select, insert, update, delete on public.password_requests to authenticated;

-- 1) الأب يطلب إعادة تعيين (من غير ما يكون داخل)
--    ما بيقولش إذا كان اسم المستخدم موجود ولا لأ، ومفيش أكتر من طلب مفتوح لنفس الحساب
create or replace function public.request_password_reset(p_username text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from profiles where username = lower(trim(p_username)) and is_active;
  if v_id is null then return; end if;
  if exists (select 1 from password_requests where profile_id = v_id and status = 'pending') then return; end if;
  insert into password_requests(profile_id, note) values (v_id, left(nullif(trim(p_note),''), 300));
end $$;
revoke all on function public.request_password_reset(text, text) from public;
grant execute on function public.request_password_reset(text, text) to anon, authenticated;

-- 2) الأب يغيّر كلمة السر بنفسه
create or replace function public.change_my_password(p_old text, p_new text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_hash text;
begin
  if auth.uid() is null then raise exception 'لازم تكون داخل'; end if;
  if length(coalesce(p_new,'')) < 4 then raise exception 'كلمة السر الجديدة 4 حروف أو أرقام على الأقل'; end if;
  select encrypted_password into v_hash from auth.users where id = auth.uid();
  if v_hash is null or crypt(coalesce(p_old,''), v_hash) <> v_hash then
    raise exception 'كلمة السر الحالية غلط';
  end if;
  if crypt(p_new, v_hash) = v_hash then raise exception 'اختار كلمة سر مختلفة عن الحالية'; end if;
  update auth.users set encrypted_password = crypt(p_new, gen_salt('bf')), updated_at = now() where id = auth.uid();
  update profiles set must_change_password = false where id = auth.uid();
end $$;
revoke all on function public.change_my_password(text, text) from public, anon;
grant execute on function public.change_my_password(text, text) to authenticated;

-- 3) السوبر أدمن: إنشاء حساب ← الأب لازم يغيّر كلمة السر أول دخول
create or replace function public.admin_create_user(
  p_username text, p_password text, p_full_name text,
  p_title text default 'القس', p_phone text default null, p_church text default null)
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_user text; v_email text;
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  v_user := lower(trim(p_username));
  if v_user !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'اسم المستخدم لازم يكون حروف إنجليزي أو أرقام (3–30)';
  end if;
  if length(coalesce(p_password,'')) < 4 then raise exception 'كلمة السر 4 حروف أو أرقام على الأقل'; end if;
  if nullif(trim(p_full_name),'') is null then raise exception 'الاسم مطلوب'; end if;
  v_email := v_user || '@majlis.app';
  if exists (select 1 from public.profiles where username = v_user)
     or exists (select 1 from auth.users where email = v_email) then
    raise exception 'اسم المستخدم ده مستخدم قبل كده';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
      crypt(p_password, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', trim(p_full_name)), now(), now(), '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
      jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now());

  insert into public.profiles (id, username, full_name, title, phone, church, must_change_password)
  values (v_id, v_user, trim(p_full_name), coalesce(nullif(p_title,''),'القس'),
          nullif(trim(p_phone),''), nullif(trim(p_church),''), true);
  return v_id;
end $$;

-- 4) السوبر أدمن: إعادة تعيين ← كلمة سر مؤقتة + يقفل الطلبات المفتوحة
create or replace function public.admin_reset_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  if length(coalesce(p_password,'')) < 4 then raise exception 'كلمة السر 4 حروف أو أرقام على الأقل'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now()
  where id = p_user;
  update public.profiles set must_change_password = (p_user <> auth.uid()) where id = p_user;
  update public.password_requests set status = 'done', handled_by = auth.uid(), handled_at = now()
  where profile_id = p_user and status = 'pending';
end $$;

grant execute on function public.admin_create_user(text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;

-- =====================================================================
-- (مدمج) أنواع تواصل إضافية — نفس محتوى 04_update_features.sql
-- =====================================================================
-- =====================================================================
--  تحديث: أنواع تواصل إضافية في سجل الجلسات (مكالمة / زيارة منزلية)
--  شغّله مرة واحدة في SQL Editor (آمن لو اتشغّل أكتر من مرة)
-- =====================================================================
alter table public.case_sessions drop constraint if exists case_sessions_session_type_check;
alter table public.case_sessions add constraint case_sessions_session_type_check
  check (session_type in ('husband','wife','joint','families','call','visit','other'));

-- =====================================================================
-- (مدمج) صلاحيات السوبر أدمن الكاملة
-- =====================================================================
-- ---------------------------------------------------------------------
-- صلاحيات السوبر أدمن الكاملة على حسابات الآباء (مسح + تعديل اسم المستخدم)
-- ---------------------------------------------------------------------

-- لما حساب أب يتمسح، السجلات اللي هو كاتبها تفضل (من غير اسمه)
alter table public.cases            drop constraint if exists cases_created_by_fkey;
alter table public.cases            add  constraint cases_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.case_priests     drop constraint if exists case_priests_added_by_fkey;
alter table public.case_priests     add  constraint case_priests_added_by_fkey foreign key (added_by) references public.profiles(id) on delete set null;
alter table public.case_sessions    drop constraint if exists case_sessions_created_by_fkey;
alter table public.case_sessions    add  constraint case_sessions_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.case_notes       alter column author_id drop not null;
alter table public.case_notes       drop constraint if exists case_notes_author_id_fkey;
alter table public.case_notes       add  constraint case_notes_author_id_fkey foreign key (author_id) references public.profiles(id) on delete set null;
alter table public.case_attachments drop constraint if exists case_attachments_uploaded_by_fkey;
alter table public.case_attachments add  constraint case_attachments_uploaded_by_fkey foreign key (uploaded_by) references public.profiles(id) on delete set null;
alter table public.case_activity    drop constraint if exists case_activity_actor_id_fkey;
alter table public.case_activity    add  constraint case_activity_actor_id_fkey foreign key (actor_id) references public.profiles(id) on delete set null;
alter table public.password_requests drop constraint if exists password_requests_handled_by_fkey;
alter table public.password_requests add  constraint password_requests_handled_by_fkey foreign key (handled_by) references public.profiles(id) on delete set null;

-- كام ملف الأب ده مسؤول عنه لوحده (قبل المسح)
create or replace function public.admin_user_cases(p_user uuid)
returns table (solo_primary int, primary_shared int, member_of int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  return query select
    (select count(*)::int from case_priests cp where cp.priest_id = p_user and cp.is_primary
       and not exists (select 1 from case_priests o where o.case_id = cp.case_id and o.priest_id <> p_user)),
    (select count(*)::int from case_priests cp where cp.priest_id = p_user and cp.is_primary
       and exists (select 1 from case_priests o where o.case_id = cp.case_id and o.priest_id <> p_user)),
    (select count(*)::int from case_priests cp where cp.priest_id = p_user and not cp.is_primary);
end $$;

-- مسح حساب أب نهائياً
--  • الملفات اللي معاه فيها أب تاني ← المسؤولية بتتنقل للأب التاني تلقائياً
--  • الملفات اللي هو لوحده عليها ← لازم تختار أب تنقلها له (p_transfer_to)
create or replace function public.admin_delete_user(p_user uuid, p_transfer_to uuid default null)
returns void language plpgsql security definer set search_path = public, auth as $$
declare r record; v_other uuid; v_solo int;
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  if p_user = auth.uid() then raise exception 'مينفعش تمسح حسابك'; end if;
  if p_transfer_to = p_user then raise exception 'اختار أب تاني'; end if;

  select count(*) into v_solo from case_priests cp
  where cp.priest_id = p_user and cp.is_primary
    and not exists (select 1 from case_priests o where o.case_id = cp.case_id and o.priest_id <> p_user);
  if v_solo > 0 and p_transfer_to is null then
    raise exception 'الأب ده مسؤول لوحده عن % ملف — اختار أب تنقل له الملفات قبل المسح', v_solo;
  end if;

  for r in select cp.case_id, c.council_id from case_priests cp join cases c on c.id = cp.case_id
           where cp.priest_id = p_user and cp.is_primary loop
    select o.priest_id into v_other from case_priests o where o.case_id = r.case_id and o.priest_id <> p_user
      order by (o.priest_id = p_transfer_to) desc, o.added_at limit 1;
    if v_other is null then
      if not public.priest_in_council(p_transfer_to, r.council_id) then
        raise exception 'الأب اللي هتنقل له الملفات لازم يكون عضو في نفس المجلس';
      end if;
      insert into case_priests(case_id, priest_id, is_primary, added_by) values (r.case_id, p_transfer_to, true, auth.uid());
    else
      update case_priests set is_primary = (priest_id = v_other) where case_id = r.case_id;
    end if;
  end loop;

  delete from case_notes where author_id = p_user and is_private;   -- ملاحظاته الخاصة محدش هيقدر يقراها
  delete from auth.users where id = p_user;                          -- بيمسح profiles والعضويات تلقائياً
  delete from profiles where id = p_user;                            -- احتياطي
end $$;

-- تعديل بيانات أب (بما فيها اسم المستخدم)
create or replace function public.admin_update_profile(
  p_user uuid, p_full_name text, p_title text, p_phone text, p_church text, p_username text default null)
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_user text;
begin
  if not public.is_super_admin() then raise exception 'للسوبر أدمن فقط'; end if;
  if p_username is not null and lower(trim(p_username)) <> (select username from profiles where id = p_user) then
    v_user := lower(trim(p_username));
    if v_user !~ '^[a-z0-9._-]{3,30}$' then
      raise exception 'اسم المستخدم لازم يكون حروف إنجليزي أو أرقام (3–30)';
    end if;
    if exists (select 1 from profiles where username = v_user and id <> p_user)
       or exists (select 1 from auth.users where email = v_user || '@majlis.app' and id <> p_user) then
      raise exception 'اسم المستخدم ده مستخدم قبل كده';
    end if;
    update auth.users set email = v_user || '@majlis.app', updated_at = now() where id = p_user;
    update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_user || '@majlis.app')
      where user_id = p_user and provider = 'email';
    update profiles set username = v_user where id = p_user;
  end if;
  update public.profiles set full_name = coalesce(nullif(trim(p_full_name),''), full_name),
      title = coalesce(p_title, title), phone = nullif(trim(p_phone),''), church = nullif(trim(p_church),'')
  where id = p_user;
end $$;
drop function if exists public.admin_update_profile(uuid, text, text, text, text);

grant execute on function public.admin_user_cases(uuid) to authenticated;
grant execute on function public.admin_delete_user(uuid, uuid) to authenticated;
grant execute on function public.admin_update_profile(uuid, text, text, text, text, text) to authenticated;
