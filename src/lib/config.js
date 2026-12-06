// ============================================================
//  بيانات الربط بـ Supabase
//  من Supabase: Project Settings ← API (أو Data API)
//   • Project URL           ← حطه في SUPABASE_URL
//   • anon / public key     ← حطه في SUPABASE_ANON_KEY
//  المفتاح ده (anon) معمول إنه يبقى ظاهر في المتصفح، ومش خطر يترفع على GitHub،
//  لأن الحماية كلها في قاعدة البيانات نفسها (RLS).
//  ⚠️ أوعى تحط هنا الـ service_role key أبداً.
// ============================================================
export const SUPABASE_URL = 'https://zlpzceptlvxtxtafpooy.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_W4xyuEnssLZ6TNe5Ku3lcw_jXPZrfzD'

// الدومين الداخلي لتسجيل الدخول باسم المستخدم (لازم يطابق ملفات SQL)
export const LOGIN_DOMAIN = 'majlis.app'
export const usernameToEmail = (u) => `${String(u || '').trim().toLowerCase()}@${LOGIN_DOMAIN}`
