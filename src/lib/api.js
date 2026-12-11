// طبقة البيانات — كل التعامل مع Supabase من هنا بس.
import { supabase, isConfigured } from './supabase'
import { usernameToEmail } from './config'

const ok = ({ data, error }) => {
  if (error) throw new Error(translate(error.message))
  return data
}

function translate(msg = '') {
  if (/Invalid login credentials/i.test(msg)) return 'اسم المستخدم أو كلمة السر غلط'
  if (/banned/i.test(msg)) return 'الحساب ده موقوف، كلّم المسؤول'
  if (/row-level security/i.test(msg)) return 'مش مسموح لك تعمل العملية دي'
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'مفيش اتصال بالإنترنت — اتأكد من النت وحاول تاني'
  if (/JWT expired|refresh token/i.test(msg)) return 'الجلسة انتهت، اعمل خروج وادخل تاني'
  return msg
}

const CASE_LIST_SELECT =
  'id, council_id, case_no, title, stage_id, priority, problem_type_ids, next_step, next_step_date, ' +
  'separated, created_at, updated_at, closed_at, ' +
  'case_parties(side, full_name, phone), case_priests(priest_id, is_primary)'

export const api = {
  mode: 'live',
  configured: isConfigured,

  // ---------- الدخول ----------
  async signIn(username, password) {
    ok(await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password }))
  },
  async signOut() { await supabase.auth.signOut() },
  async getSession() { return ok(await supabase.auth.getSession()).session },
  onAuthChange(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => cb(session))
    return () => data.subscription.unsubscribe()
  },
  async changePassword(oldPassword, newPassword) {
    ok(await supabase.rpc('change_my_password', { p_old: oldPassword, p_new: newPassword }))
  },
  async requestPasswordReset(username, note) {
    ok(await supabase.rpc('request_password_reset', { p_username: username, p_note: note || null }))
  },
  async listPasswordRequests() {
    return ok(await supabase.from('password_requests')
      .select('*, profile:profiles!password_requests_profile_id_fkey(id, username, full_name, title, phone)')
      .eq('status', 'pending').order('created_at', { ascending: false }))
  },
  async dismissPasswordRequest(id) {
    ok(await supabase.from('password_requests').update({ status: 'dismissed', handled_at: new Date().toISOString() }).eq('id', id))
  },

  // ---------- أنا ----------
  async getMe() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const profile = ok(await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle())
    if (!profile) return null
    const memberships = ok(await supabase.from('council_members')
      .select('role, is_active, council:councils(id, name, diocese, location, meeting_day, is_active)')
      .eq('priest_id', user.id).eq('is_active', true))
    let councils = memberships
      .filter((m) => m.council && m.council.is_active)
      .map((m) => ({ ...m.council, my_role: m.role }))
    // السوبر أدمن بيشوف كل المجالس
    if (profile.is_super_admin) {
      const all = ok(await supabase.from('councils').select('id, name, diocese, location, meeting_day, is_active')
        .eq('is_active', true).order('name'))
      const mine = new Map(councils.map((c) => [c.id, c]))
      councils = all.map((c) => mine.get(c.id) || { ...c, my_role: 'admin' })
    }
    return { ...profile, councils }
  },
  async updateMyProfile(patch) {
    const { data: { user } } = await supabase.auth.getUser()
    ok(await supabase.from('profiles').update({ phone: patch.phone, church: patch.church }).eq('id', user.id))
  },

  // ---------- الإعدادات والقوائم ----------
  async getSettings() {
    return ok(await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle())
  },
  async updateSettings(patch) {
    ok(await supabase.from('app_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1))
  },
  async getStages() { return ok(await supabase.from('case_stages').select('*').order('sort')) },
  async getProblemTypes() { return ok(await supabase.from('problem_types').select('*').order('sort')) },
  async saveLookup(table, row) {
    if (!['case_stages', 'problem_types'].includes(table)) throw new Error('جدول غير مسموح')
    const { id, ...rest } = row
    if (id) ok(await supabase.from(table).update(rest).eq('id', id))
    else ok(await supabase.from(table).insert(rest))
  },
  async deleteLookup(table, id) {
    if (!['case_stages', 'problem_types'].includes(table)) throw new Error('جدول غير مسموح')
    ok(await supabase.from(table).delete().eq('id', id))
  },

  // ---------- الحالات ----------
  async listCases(councilId) {
    return ok(await supabase.from('cases').select(CASE_LIST_SELECT)
      .eq('council_id', councilId).order('updated_at', { ascending: false }))
  },
  async getCase(id) {
    const c = ok(await supabase.from('cases')
      .select('*, case_parties(*), case_children(*), case_priests(priest_id, is_primary, added_at)')
      .eq('id', id).maybeSingle())
    if (!c) return null
    c.case_children = (c.case_children || []).sort((a, b) => a.sort - b.sort)
    return c
  },
  async createCase(councilId, { caseData, husband, wife, children, coPriests }) {
    return ok(await supabase.rpc('create_case', {
      p_council: councilId, p_case: caseData, p_husband: husband, p_wife: wife,
      p_children: children, p_co_priests: coPriests || [],
    }))
  },
  async updateCase(id, { caseData, husband, wife, children }) {
    ok(await supabase.rpc('update_case', {
      p_id: id, p_case: caseData, p_husband: husband, p_wife: wife, p_children: children,
    }))
  },
  async setStage(id, stageId, note) {
    ok(await supabase.rpc('set_case_stage', { p_id: id, p_stage: stageId, p_note: note || null }))
  },
  async setNextStep(id, step, date) {
    ok(await supabase.rpc('set_next_step', { p_id: id, p_step: step || null, p_date: date || null }))
  },
  async deleteCase(id) {
    const rows = ok(await supabase.from('cases').delete().eq('id', id).select('id'))
    if (!rows?.length) throw new Error('حذف الملف مسموح للأب المسؤول الأساسي أو رئيس المجلس فقط')
  },
  async logAccess(caseId, action) {
    try { await supabase.rpc('log_case_access', { p_case: caseId, p_action: action }) } catch { /* لا يوقف الشاشة */ }
  },

  // ---------- آباء الحالة ----------
  async councilPriests(councilId) {
    return ok(await supabase.rpc('council_priests', { p_council: councilId }))
  },
  async addCasePriest(caseId, priestId) {
    const { data: { user } } = await supabase.auth.getUser()
    ok(await supabase.from('case_priests').insert({ case_id: caseId, priest_id: priestId, added_by: user.id }))
  },
  async removeCasePriest(caseId, priestId) {
    const rows = ok(await supabase.from('case_priests').delete()
      .eq('case_id', caseId).eq('priest_id', priestId).select('priest_id'))
    if (!rows?.length) throw new Error('مش مسموح تشيل الأب ده من الملف')
  },
  async setCasePrimary(caseId, priestId) {
    ok(await supabase.rpc('set_case_primary', { p_id: caseId, p_priest: priestId }))
  },

  // ---------- الجلسات ----------
  async listSessions(caseId) {
    return ok(await supabase.from('case_sessions').select('*').eq('case_id', caseId)
      .order('session_date', { ascending: false }))
  },
  async upcomingSessions(councilId, fromISO, toISO) {
    let q = supabase.from('case_sessions')
      .select('*, cs:cases!inner(id, case_no, title, council_id, case_parties(side, full_name))')
      .eq('cs.council_id', councilId).eq('status', 'planned')
      .order('session_date', { ascending: true })
    if (fromISO) q = q.gte('session_date', fromISO)
    if (toISO) q = q.lte('session_date', toISO)
    return ok(await q)
  },
  async saveSession(row) {
    const { id, ...rest } = row
    if (id) ok(await supabase.from('case_sessions').update(rest).eq('id', id))
    else {
      const { data: { user } } = await supabase.auth.getUser()
      ok(await supabase.from('case_sessions').insert({ ...rest, created_by: user.id }))
    }
  },
  async deleteSession(id) { ok(await supabase.from('case_sessions').delete().eq('id', id)) },

  // ---------- الملاحظات ----------
  async listNotes(caseId) {
    return ok(await supabase.from('case_notes').select('*').eq('case_id', caseId)
      .order('created_at', { ascending: false }))
  },
  async addNote(caseId, body, isPrivate) {
    const { data: { user } } = await supabase.auth.getUser()
    ok(await supabase.from('case_notes').insert({ case_id: caseId, body, is_private: isPrivate, author_id: user.id }))
  },
  async deleteNote(id) { ok(await supabase.from('case_notes').delete().eq('id', id)) },

  // ---------- المرفقات ----------
  async listAttachments(caseId) {
    return ok(await supabase.from('case_attachments').select('*').eq('case_id', caseId)
      .order('created_at', { ascending: false }))
  },
  async uploadAttachment(caseId, file) {
    if (file.size > 20 * 1024 * 1024) throw new Error('حجم الملف أكبر من 20 ميجا')
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${caseId}/${crypto.randomUUID()}.${ext}`
    ok(await supabase.storage.from('case-files').upload(path, file, { contentType: file.type, upsert: false }))
    const { data: { user } } = await supabase.auth.getUser()
    const res = await supabase.from('case_attachments').insert({
      case_id: caseId, storage_path: path, file_name: file.name, mime: file.type, size: file.size, uploaded_by: user.id,
    })
    if (res.error) {
      await supabase.storage.from('case-files').remove([path])
      ok(res)
    }
  },
  async attachmentUrl(path) {
    const d = ok(await supabase.storage.from('case-files').createSignedUrl(path, 60))
    return d.signedUrl
  },
  async deleteAttachment(att) {
    ok(await supabase.from('case_attachments').delete().eq('id', att.id))
    await supabase.storage.from('case-files').remove([att.storage_path])
  },

  // ---------- سجل الأحداث ----------
  async listActivity(caseId) {
    return ok(await supabase.from('case_activity').select('*').eq('case_id', caseId)
      .order('created_at', { ascending: false }).limit(200))
  },

  // ---------- السوبر أدمن ----------
  async listCouncils() { return ok(await supabase.from('councils').select('*').order('name')) },
  async saveCouncil(row) {
    const { id, case_seq, created_at, ...rest } = row
    if (id) ok(await supabase.from('councils').update(rest).eq('id', id))
    else ok(await supabase.from('councils').insert(rest))
  },
  async deleteCouncil(id) {
    const res = await supabase.from('councils').delete().eq('id', id)
    if (res.error && /foreign key/i.test(res.error.message))
      throw new Error('المجلس فيه ملفات، مينفعش يتحذف. ممكن توقفه بدل الحذف.')
    ok(res)
  },
  async listProfiles() { return ok(await supabase.from('profiles').select('*').order('full_name')) },
  async listAllMembers() {
    return ok(await supabase.from('council_members').select('*'))
  },
  async setMember(councilId, priestId, patch) {
    ok(await supabase.from('council_members').upsert({ council_id: councilId, priest_id: priestId, ...patch }))
  },
  async removeMember(councilId, priestId) {
    ok(await supabase.from('council_members').delete().eq('council_id', councilId).eq('priest_id', priestId))
  },
  async adminUsers(action, p) {
    if (action === 'create') {
      return ok(await supabase.rpc('admin_create_user', {
        p_username: p.username, p_password: p.password, p_full_name: p.full_name,
        p_title: p.title || 'القس', p_phone: p.phone || null, p_church: p.church || null,
      }))
    }
    if (action === 'reset_password') return ok(await supabase.rpc('admin_reset_password', { p_user: p.user_id, p_password: p.password }))
    if (action === 'set_active') return ok(await supabase.rpc('admin_set_active', { p_user: p.user_id, p_active: !!p.active }))
    if (action === 'update_profile') {
      return ok(await supabase.rpc('admin_update_profile', {
        p_user: p.user_id, p_full_name: p.full_name, p_title: p.title, p_phone: p.phone || null, p_church: p.church || null,
        p_username: p.username || null,
      }))
    }
    if (action === 'delete') return ok(await supabase.rpc('admin_delete_user', { p_user: p.user_id, p_transfer_to: p.transfer_to || null }))
    if (action === 'cases') return (ok(await supabase.rpc('admin_user_cases', { p_user: p.user_id })) || [])[0]
    throw new Error('عملية غير معروفة')
  },
  async councilStats() { return ok(await supabase.rpc('admin_council_stats')) },
  async accessLog(limit = 200) { return ok(await supabase.rpc('admin_access_log', { p_limit: limit })) },
}
