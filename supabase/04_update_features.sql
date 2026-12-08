-- =====================================================================
--  تحديث: أنواع تواصل إضافية في سجل الجلسات (مكالمة / زيارة منزلية)
--  شغّله مرة واحدة في SQL Editor (آمن لو اتشغّل أكتر من مرة)
-- =====================================================================
alter table public.case_sessions drop constraint if exists case_sessions_session_type_check;
alter table public.case_sessions add constraint case_sessions_session_type_check
  check (session_type in ('husband','wife','joint','families','call','visit','other'));
