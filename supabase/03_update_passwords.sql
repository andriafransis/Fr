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
