-- =====================================================================
--  عمل حساب السوبر أدمن (إنت) — شغّله مرة واحدة بعد 01_schema.sql
--  غيّر اسم المستخدم وكلمة السر في السطرين اللي تحت قبل ما تشغّله.
--  لو الحساب موجود قبل كده، الملف ده بيحدّث كلمة السر بس ويرجّعه سوبر أدمن.
-- =====================================================================
do $$
declare
  v_username  text := 'andria';              -- اسم المستخدم (إنجليزي)
  v_password  text := 'Majlis@2026';         -- كلمة السر — غيّرها!
  v_full_name text := 'اندريا فرانسيس';
  v_email     text;
  v_id        uuid;
begin
  v_email := lower(v_username) || '@majlis.app';
  select id into v_id from auth.users where email = v_email;

  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
        extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', v_full_name), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
        jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
        'email', now(), now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()), banned_until = null, updated_at = now()
    where id = v_id;
  end if;

  insert into public.profiles (id, username, full_name, title, is_super_admin, is_active)
  values (v_id, lower(v_username), v_full_name, '', true, true)
  on conflict (id) do update set is_super_admin = true, is_active = true;

  raise notice 'تمام — ادخل البرنامج باسم المستخدم: % ', v_username;
end $$;

-- للتأكد: المفروض يطلع صف واحد فيه is_super_admin = true
select username, full_name, is_super_admin, is_active from public.profiles where is_super_admin;
