-- =====================================================================
--  تحديث: صلاحيات السوبر أدمن الكاملة + كلمة سر من 4 حروف/أرقام
--  شغّله مرة واحدة في SQL Editor (آمن لو اتشغّل أكتر من مرة)
--   • مسح حساب أب (مع نقل ملفاته لأب تاني)
--   • تعديل اسم المستخدم
--   • أقل طول لكلمة السر = 4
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
