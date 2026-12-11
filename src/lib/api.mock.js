// نسخة تجريبية (Demo) من طبقة البيانات — بتشتغل في الذاكرة من غير Supabase.
// مش بتدخل في البرنامج الحقيقي؛ بتستخدم بس لمعاينة الشاشات. كل البيانات وهمية.
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
const now = () => new Date().toISOString()
const day = (d, h = 18) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString() }
const dateOnly = (d) => day(d).slice(0, 10)
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 120))

const C1 = 'c-ainshams', C2 = 'c-heliopolis'
const db = {
  settings: { id: 1, app_name: 'منظومة المجلس', app_subtitle: '(المجلس الملّي)', credit: 'Created by Andria Fransis', auto_lock_minutes: 5, support_phone: '01000000000' },
  profiles: [
    { id: 'u-admin', username: 'andria', full_name: 'اندريا فرانسيس', title: '', is_super_admin: true, is_active: true, phone: '' },
    { id: 'u-p1', username: 'boulos', full_name: 'بولس جرجس', title: 'القمص', is_super_admin: false, is_active: true, phone: '01000000001', church: 'كنيسة السيدة العذراء' },
    { id: 'u-p2', username: 'mina', full_name: 'مينا عادل', title: 'القس', is_super_admin: false, is_active: true, phone: '01000000002', church: 'كنيسة مارجرجس' },
    { id: 'u-p3', username: 'antonios', full_name: 'أنطونيوس فهيم', title: 'القس', is_super_admin: false, is_active: true, phone: '01000000003', church: 'كنيسة الأنبا أنطونيوس' },
    { id: 'u-p4', username: 'yohanna', full_name: 'يوحنا سمير', title: 'القمص', is_super_admin: false, is_active: true, phone: '01000000004', church: 'كنيسة مار مرقس' },
  ],
  councils: [
    { id: C1, name: 'مجلس إيبارشية عين شمس', diocese: 'عين شمس', location: 'المقر البابوي — قاعة المجلس', meeting_day: 'الثلاثاء', is_active: true, case_seq: 4 },
    { id: C2, name: 'مجلس مصر الجديدة', diocese: 'مصر الجديدة', location: '', meeting_day: 'الخميس', is_active: true, case_seq: 0 },
  ],
  members: [
    { council_id: C1, priest_id: 'u-p1', role: 'member', is_active: true },
    { council_id: C1, priest_id: 'u-p2', role: 'member', is_active: true },
    { council_id: C1, priest_id: 'u-p3', role: 'head', is_active: true },
    { council_id: C2, priest_id: 'u-p4', role: 'member', is_active: true },
  ],
  stages: [
    ['جديدة', '#6b7280', false], ['تحت الدراسة', '#2563a8', false], ['جلسات استماع', '#8a5a1f', false],
    ['جلسات صلح', '#a0522d', false], ['متابعة بعد الصلح', '#4d7c55', false], ['تم الصلح', '#2f7d4a', true],
    ['محوّلة لجهة أخرى', '#6d4c8a', true], ['مغلقة', '#3f3f46', true],
  ].map(([name, color, is_closed], i) => ({ id: i + 1, name, color, is_closed, sort: (i + 1) * 10, is_active: true })),
  ptypes: ['خلافات مالية', 'تدخّل الأهل', 'هجر / ترك منزل الزوجية', 'شك / عدم ثقة', 'سوء معاملة', 'إدمان', 'عدم توافق', 'مشاكل خاصة بالأولاد', 'مشاكل سكن', 'طلب انفصال', 'أخرى']
    .map((name, i) => ({ id: i + 1, name, sort: (i + 1) * 10, is_active: true })),
  pwreq: [],
  cases: [], parties: [], children: [], cpriests: [], sessions: [], notes: [], atts: [], activity: [], log: [],
}

// بيانات تجريبية للحالات
function seedCase(no, title, stage, priority, ptypes, h, w, kids, priests, extra = {}) {
  const id = 'k' + no
  db.cases.push({ id, council_id: C1, case_no: no, title, stage_id: stage, priority, problem_type_ids: ptypes,
    summary: extra.summary || '', husband_demands: extra.hd || '', wife_demands: extra.wd || '',
    marriage_date: extra.md || '2016-04-22', marriage_church: extra.mc || 'كنيسة السيدة العذراء', marriage_priest: '',
    separated: !!extra.sep, separation_date: extra.sep || null, living_situation: extra.ls || '', previous_attempts: '',
    source: extra.src || 'أب الاعتراف', referred_by: '', next_step: extra.ns || '', next_step_date: extra.nsd || null,
    outcome: '', closed_at: null, created_by: priests[0], created_at: day(-40 + no), updated_at: day(-no) })
  db.parties.push({ id: uid(), case_id: id, side: 'husband', ...h }, { id: uid(), case_id: id, side: 'wife', ...w })
  kids.forEach((k, i) => db.children.push({ id: uid(), case_id: id, sort: i + 1, ...k }))
  priests.forEach((p, i) => db.cpriests.push({ case_id: id, priest_id: p, is_primary: i === 0, added_at: day(-30) }))
  db.activity.push({ id: db.activity.length + 1, case_id: id, actor_id: priests[0], kind: 'created', details: { case_no: no }, created_at: day(-40 + no) })
  return id
}
const k1 = seedCase(1, 'أسرة م. ف.', 4, 'urgent', [1, 2],
  { full_name: 'مايكل فايز (بيانات تجريبية)', phone: '0111 000 0001', job: 'محاسب', church: 'مارجرجس', confession_father: 'القس مينا عادل' },
  { full_name: 'مارينا سامي (بيانات تجريبية)', phone: '0122 000 0002', job: 'مدرّسة', church: 'العذراء', confession_father: 'القمص بولس جرجس' },
  [{ full_name: 'يوسف', gender: 'm', birth_date: '2018-03-10', lives_with: 'مع الأم' }, { full_name: 'ماريا', gender: 'f', birth_date: '2021-09-02', lives_with: 'مع الأم' }],
  ['u-p1', 'u-p2'],
  { summary: 'خلاف على المصروفات وتدخّل أهل الزوج في قرارات البيت. الزوجة عند أهلها من شهرين.', hd: 'رجوع الزوجة للبيت.', wd: 'سكن مستقل بعيد عن أهل الزوج.', sep: dateOnly(-60), ls: 'الزوجة والأولاد عند أهلها', ns: 'جلسة مشتركة مع الطرفين', nsd: dateOnly(2) })
seedCase(2, 'أسرة ج. ن.', 3, 'normal', [7],
  { full_name: 'جورج نبيل (بيانات تجريبية)', phone: '0100 000 0003' }, { full_name: 'نرمين عماد (بيانات تجريبية)', phone: '0100 000 0004' },
  [], ['u-p1'], { summary: 'عدم توافق وكثرة خناقات بعد سنة جواز.', ns: 'استماع للزوجة', nsd: dateOnly(5) })
seedCase(3, 'أسرة ر. ع.', 6, 'normal', [1],
  { full_name: 'رامي عزت (بيانات تجريبية)' }, { full_name: 'رانيا عبده (بيانات تجريبية)' },
  [{ full_name: 'كيرلس', gender: 'm', birth_date: '2014-01-01', lives_with: 'مع الوالدين' }], ['u-p1', 'u-p3'], { summary: 'خلاف مالي، تم الصلح.' })
seedCase(4, 'أسرة ب. ش.', 1, 'very_urgent', [5, 10],
  { full_name: 'بيتر شكري (بيانات تجريبية)' }, { full_name: 'بسمة شريف (بيانات تجريبية)' }, [], ['u-p2'],
  { summary: 'طلب انفصال عاجل.', ns: 'اتصال بأب الاعتراف', nsd: dateOnly(-1) })
db.sessions.push(
  { id: uid(), case_id: k1, session_date: day(-10), status: 'done', session_type: 'husband', place: 'قاعة المجلس', attendees: 'الزوج',
    summary: 'الزوج متمسك برجوع الزوجة ومش رافض فكرة السكن المستقل بس ظروفه المادية صعبة.', decisions: 'مراجعة الدخل والمصروفات.', commitments: 'يجيب ورقة بالدخل الشهري.', created_by: 'u-p1' },
  { id: uid(), case_id: k1, session_date: day(-5), status: 'done', session_type: 'wife', place: 'قاعة المجلس', attendees: 'الزوجة ووالدتها',
    summary: 'الزوجة مستعدة ترجع بشرط سكن مستقل.', decisions: 'جلسة مشتركة.', commitments: '', created_by: 'u-p2' },
  { id: uid(), case_id: k1, session_date: day(2), status: 'planned', session_type: 'joint', place: 'قاعة المجلس', attendees: '', summary: '', decisions: '', commitments: '', created_by: 'u-p1' },
  { id: uid(), case_id: 'k2', session_date: day(5, 19), status: 'planned', session_type: 'wife', place: 'كنيسة العذراء', attendees: '', summary: '', decisions: '', commitments: '', created_by: 'u-p1' },
)
db.pwreq.push({ id: 'r1', profile_id: 'u-p4', note: 'نسيت كلمة السر', status: 'pending', created_at: day(0, 8) })
db.notes.push({ id: uid(), case_id: k1, author_id: 'u-p1', body: 'محتاج أكلّم أب اعتراف الزوج قبل الجلسة المشتركة.', is_private: true, created_at: day(-3) })
db.activity.push({ id: 100, case_id: k1, actor_id: 'u-p1', kind: 'stage', details: { from: 3, to: 4, note: 'الطرفين وافقوا على جلسة صلح' }, created_at: day(-4) })

let me = null
const mine = (id) => {
  const c = db.cases.find((x) => x.id === id)
  if (!c || !me) return false
  const inCouncil = db.members.some((m) => m.council_id === c.council_id && m.priest_id === me && m.is_active)
  const head = db.members.some((m) => m.council_id === c.council_id && m.priest_id === me && m.is_active && m.role === 'head')
  return (inCouncil && db.cpriests.some((p) => p.case_id === id && p.priest_id === me)) || head || isAdmin()
}
const act = (case_id, kind, details = {}) => db.activity.push({ id: db.activity.length + 1000, case_id, actor_id: me, kind, details, created_at: now() })
const listeners = new Set()
const emit = () => listeners.forEach((cb) => cb(me ? { user: { id: me } } : null))
const deny = () => { throw new Error('مش مسموح لك تعمل العملية دي') }
const isAdmin = () => db.profiles.find((p) => p.id === me)?.is_super_admin

export const api = {
  mode: 'demo',
  configured: true,
  async signIn(username) {
    const p = db.profiles.find((x) => x.username === String(username).trim().toLowerCase())
    if (!p) throw new Error('اسم المستخدم أو كلمة السر غلط')
    if (!p.is_active) throw new Error('الحساب ده موقوف، كلّم المسؤول')
    me = p.id; emit()
  },
  async signOut() { me = null; emit() },
  async getSession() { return me ? { user: { id: me } } : null },
  onAuthChange(cb) { listeners.add(cb); return () => listeners.delete(cb) },
  async changePassword(oldPw, newPw) {
    if (!newPw || newPw.length < 4) throw new Error('كلمة السر الجديدة 4 حروف أو أرقام على الأقل')
    db.profiles.find((x) => x.id === me).must_change_password = false
    return wait(true)
  },
  async requestPasswordReset(username, note) {
    const p = db.profiles.find((x) => x.username === String(username).trim().toLowerCase())
    if (p && !db.pwreq.some((r) => r.profile_id === p.id)) db.pwreq.push({ id: uid(), profile_id: p.id, note, status: 'pending', created_at: now() })
  },
  async listPasswordRequests() {
    return wait(db.pwreq.filter((r) => r.status === 'pending').map((r) => ({ ...r, profile: db.profiles.find((p) => p.id === r.profile_id) })))
  },
  async dismissPasswordRequest(id) { db.pwreq.find((r) => r.id === id).status = 'dismissed' },
  async getMe() {
    const p = db.profiles.find((x) => x.id === me); if (!p) return null
    let councils = db.members.filter((m) => m.priest_id === me && m.is_active)
      .map((m) => ({ ...db.councils.find((c) => c.id === m.council_id), my_role: m.role }))
    if (p.is_super_admin) councils = db.councils.filter((c) => c.is_active).map((c) => councils.find((x) => x.id === c.id) || { ...c, my_role: 'admin' })
    return wait({ ...p, councils })
  },
  async updateMyProfile(patch) { Object.assign(db.profiles.find((x) => x.id === me), { phone: patch.phone, church: patch.church }) },
  async getSettings() { return wait(db.settings) },
  async updateSettings(patch) { if (!isAdmin()) deny(); Object.assign(db.settings, patch) },
  async getStages() { return wait([...db.stages].sort((a, b) => a.sort - b.sort)) },
  async getProblemTypes() { return wait([...db.ptypes].sort((a, b) => a.sort - b.sort)) },
  async saveLookup(table, row) {
    if (!isAdmin()) deny()
    const arr = table === 'case_stages' ? db.stages : db.ptypes
    if (row.id) Object.assign(arr.find((x) => x.id === row.id), row)
    else arr.push({ is_active: true, ...row, id: Math.max(0, ...arr.map((x) => x.id)) + 1 })
  },
  async deleteLookup(table, id) {
    if (!isAdmin()) deny()
    const arr = table === 'case_stages' ? db.stages : db.ptypes
    arr.splice(arr.findIndex((x) => x.id === id), 1)
  },
  async listCases(councilId) {
    const rows = db.cases.filter((c) => c.council_id === councilId && mine(c.id)).map((c) => ({
      ...c,
      case_parties: db.parties.filter((p) => p.case_id === c.id).map(({ side, full_name, phone }) => ({ side, full_name, phone })),
      case_priests: db.cpriests.filter((p) => p.case_id === c.id).map(({ priest_id, is_primary }) => ({ priest_id, is_primary })),
    }))
    return wait(rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at)))
  },
  async getCase(id) {
    if (!mine(id)) return null
    const c = db.cases.find((x) => x.id === id)
    return wait({ ...c, case_parties: db.parties.filter((p) => p.case_id === id),
      case_children: db.children.filter((p) => p.case_id === id).sort((a, b) => a.sort - b.sort),
      case_priests: db.cpriests.filter((p) => p.case_id === id) })
  },
  async createCase(councilId, { caseData, husband, wife, children, coPriests }) {
    const member = db.members.some((m) => m.council_id === councilId && m.priest_id === me && m.is_active)
    if (!member && !isAdmin()) throw new Error('لازم تكون عضو في المجلس عشان تضيف حالة')
    if (!member && !(coPriests || []).length) throw new Error('اختار الأب المسؤول عن الحالة من آباء المجلس')
    const council = db.councils.find((c) => c.id === councilId); council.case_seq += 1
    const id = uid()
    db.cases.push({ ...caseData, id, council_id: councilId, case_no: council.case_seq, stage_id: caseData.stage_id || db.stages[0].id,
      created_by: me, created_at: now(), updated_at: now(), closed_at: null, outcome: '' })
    db.parties.push({ ...husband, id: uid(), case_id: id, side: 'husband' }, { ...wife, id: uid(), case_id: id, side: 'wife' })
    children.filter((k) => k.full_name).forEach((k, i) => db.children.push({ ...k, id: uid(), case_id: id, sort: i + 1 }))
    if (member) db.cpriests.push({ case_id: id, priest_id: me, is_primary: true, added_at: now() })
    ;(coPriests || []).forEach((p, i) => db.cpriests.push({ case_id: id, priest_id: p, is_primary: !member && i === 0, added_at: now() }))
    act(id, 'created', { case_no: council.case_seq })
    return id
  },
  async updateCase(id, { caseData, husband, wife, children }) {
    if (!mine(id)) deny()
    const c = db.cases.find((x) => x.id === id)
    Object.assign(c, caseData, { updated_at: now() })
    Object.assign(db.parties.find((p) => p.case_id === id && p.side === 'husband'), husband)
    Object.assign(db.parties.find((p) => p.case_id === id && p.side === 'wife'), wife)
    db.children = db.children.filter((k) => k.case_id !== id)
    children.filter((k) => k.full_name).forEach((k, i) => db.children.push({ ...k, id: uid(), case_id: id, sort: i + 1 }))
    act(id, 'edit')
  },
  async setStage(id, stageId, note) {
    if (!mine(id)) deny()
    const c = db.cases.find((x) => x.id === id); const from = c.stage_id
    const st = db.stages.find((s) => s.id === stageId)
    Object.assign(c, { stage_id: stageId, updated_at: now(), closed_at: st.is_closed ? now() : null })
    act(id, 'stage', { from, to: stageId, note })
  },
  async setNextStep(id, step, date) {
    if (!mine(id)) deny()
    Object.assign(db.cases.find((x) => x.id === id), { next_step: step, next_step_date: date || null, updated_at: now() })
    act(id, 'next_step', { step, date })
  },
  async deleteCase(id) {
    const c = db.cases.find((x) => x.id === id)
    const primary = db.cpriests.some((p) => p.case_id === id && p.priest_id === me && p.is_primary)
    const head = db.members.some((m) => m.council_id === c?.council_id && m.priest_id === me && m.role === 'head')
    if (!primary && !head && !isAdmin()) throw new Error('حذف الملف مسموح للأب المسؤول الأساسي أو رئيس المجلس فقط')
    db.cases = db.cases.filter((x) => x.id !== id)
  },
  async logAccess(caseId, action) {
    const c = db.cases.find((x) => x.id === caseId)
    db.log.unshift({ id: db.log.length + 1, at: now(), action, case_no: c?.case_no, user_id: me, council_id: c?.council_id })
  },
  async councilPriests(councilId) {
    return wait(db.members.filter((m) => m.council_id === councilId && m.is_active).map((m) => {
      const p = db.profiles.find((x) => x.id === m.priest_id)
      return { id: p.id, title: p.title, full_name: p.full_name, role: m.role }
    }))
  },
  async addCasePriest(caseId, priestId) {
    if (!mine(caseId)) deny()
    const c = db.cases.find((x) => x.id === caseId)
    if (!db.members.some((m) => m.council_id === c.council_id && m.priest_id === priestId && m.is_active)) throw new Error('الأب ده مش عضو في مجلس الحالة')
    db.cpriests.push({ case_id: caseId, priest_id: priestId, is_primary: false, added_at: now() })
    act(caseId, 'priest_added', { priest_id: priestId })
  },
  async removeCasePriest(caseId, priestId) {
    const row = db.cpriests.find((p) => p.case_id === caseId && p.priest_id === priestId)
    if (!row || row.is_primary) throw new Error('مش مسموح تشيل الأب ده من الملف')
    db.cpriests = db.cpriests.filter((p) => p !== row)
    act(caseId, 'priest_removed', { priest_id: priestId })
  },
  async setCasePrimary(caseId, priestId) {
    db.cpriests.filter((p) => p.case_id === caseId).forEach((p) => { p.is_primary = p.priest_id === priestId })
  },
  async listSessions(caseId) {
    return wait(db.sessions.filter((s) => s.case_id === caseId).sort((a, b) => b.session_date.localeCompare(a.session_date)))
  },
  async upcomingSessions(councilId, fromISO, toISO) {
    return wait(db.sessions.filter((s) => {
      const c = db.cases.find((x) => x.id === s.case_id)
      return c && c.council_id === councilId && mine(c.id) && s.status === 'planned' &&
        (!fromISO || s.session_date >= fromISO) && (!toISO || s.session_date <= toISO)
    }).sort((a, b) => a.session_date.localeCompare(b.session_date)).map((s) => {
      const c = db.cases.find((x) => x.id === s.case_id)
      return { ...s, cs: { ...c, case_parties: db.parties.filter((p) => p.case_id === c.id) } }
    }))
  },
  async saveSession(row) {
    if (!mine(row.case_id)) deny()
    if (row.id) {
      const s = db.sessions.find((x) => x.id === row.id)
      if (s.status !== row.status) act(row.case_id, 'session', { action: 'status', status: row.status, type: row.session_type, date: row.session_date })
      Object.assign(s, row)
    } else {
      db.sessions.push({ ...row, id: uid(), created_by: me })
      act(row.case_id, 'session', { action: 'add', status: row.status, type: row.session_type, date: row.session_date })
    }
  },
  async deleteSession(id) { db.sessions = db.sessions.filter((s) => s.id !== id) },
  async listNotes(caseId) {
    return wait(db.notes.filter((n) => n.case_id === caseId && (!n.is_private || n.author_id === me)).sort((a, b) => b.created_at.localeCompare(a.created_at)))
  },
  async addNote(caseId, body, isPrivate) { db.notes.push({ id: uid(), case_id: caseId, author_id: me, body, is_private: isPrivate, created_at: now() }) },
  async deleteNote(id) { db.notes = db.notes.filter((n) => n.id !== id) },
  async listAttachments(caseId) { return wait(db.atts.filter((a) => a.case_id === caseId)) },
  async uploadAttachment(caseId, file) {
    db.atts.unshift({ id: uid(), case_id: caseId, storage_path: caseId + '/' + uid(), file_name: file.name, mime: file.type, size: file.size, uploaded_by: me, created_at: now(), _blob: URL.createObjectURL(file) })
    act(caseId, 'attachment', { action: 'add', name: file.name })
  },
  async attachmentUrl(path) { return db.atts.find((a) => a.storage_path === path)?._blob || '#' },
  async deleteAttachment(att) { db.atts = db.atts.filter((a) => a.id !== att.id) },
  async listActivity(caseId) { return wait(db.activity.filter((a) => a.case_id === caseId).sort((a, b) => b.created_at.localeCompare(a.created_at))) },
  async listCouncils() { return wait(db.councils) },
  async saveCouncil(row) {
    if (row.id) Object.assign(db.councils.find((c) => c.id === row.id), row)
    else db.councils.push({ is_active: true, ...row, id: uid(), case_seq: 0 })
  },
  async deleteCouncil(id) {
    if (db.cases.some((c) => c.council_id === id)) throw new Error('المجلس فيه ملفات، مينفعش يتحذف. ممكن توقفه بدل الحذف.')
    db.councils = db.councils.filter((c) => c.id !== id)
  },
  async listProfiles() { return wait(db.profiles) },
  async listAllMembers() { return wait(db.members) },
  async setMember(councilId, priestId, patch) {
    const m = db.members.find((x) => x.council_id === councilId && x.priest_id === priestId)
    if (m) Object.assign(m, patch); else db.members.push({ council_id: councilId, priest_id: priestId, role: 'member', is_active: true, ...patch })
  },
  async removeMember(councilId, priestId) { db.members = db.members.filter((x) => !(x.council_id === councilId && x.priest_id === priestId)) },
  async adminUsers(action, p) {
    if (action === 'create') {
      if (db.profiles.some((x) => x.username === p.username)) throw new Error('اسم المستخدم ده مستخدم قبل كده')
      db.profiles.push({ id: uid(), username: p.username, full_name: p.full_name, title: p.title, phone: p.phone, church: p.church, is_active: true, is_super_admin: false, must_change_password: true })
    }
    if (action === 'reset_password') {
      const p2 = db.profiles.find((x) => x.id === p.user_id); p2.must_change_password = p.user_id !== me
      db.pwreq.filter((r) => r.profile_id === p.user_id).forEach((r) => { r.status = 'done' })
    }
    if (action === 'set_active') db.profiles.find((x) => x.id === p.user_id).is_active = p.active
    if (action === 'update_profile') {
      if (p.username && db.profiles.some((x) => x.username === p.username && x.id !== p.user_id)) throw new Error('اسم المستخدم ده مستخدم قبل كده')
      Object.assign(db.profiles.find((x) => x.id === p.user_id), { full_name: p.full_name, title: p.title, phone: p.phone, church: p.church, ...(p.username ? { username: p.username } : {}) })
    }
    if (action === 'cases') {
      const mine = db.cpriests.filter((x) => x.priest_id === p.user_id)
      const solo = mine.filter((x) => x.is_primary && !db.cpriests.some((o) => o.case_id === x.case_id && o.priest_id !== p.user_id)).length
      return { solo_primary: solo, primary_shared: mine.filter((x) => x.is_primary).length - solo, member_of: mine.filter((x) => !x.is_primary).length }
    }
    if (action === 'delete') {
      if (p.user_id === me) throw new Error('مينفعش تمسح حسابك')
      db.cpriests.filter((x) => x.priest_id === p.user_id && x.is_primary).forEach((x) => {
        const other = db.cpriests.find((o) => o.case_id === x.case_id && o.priest_id !== p.user_id)
        if (other) other.is_primary = true
        else if (p.transfer_to) db.cpriests.push({ case_id: x.case_id, priest_id: p.transfer_to, is_primary: true, added_at: now() })
        else throw new Error('الأب ده مسؤول لوحده عن ملفات — اختار أب تنقل له الملفات قبل المسح')
      })
      db.cpriests = db.cpriests.filter((x) => x.priest_id !== p.user_id)
      db.members = db.members.filter((x) => x.priest_id !== p.user_id)
      db.profiles = db.profiles.filter((x) => x.id !== p.user_id)
    }
    return { ok: true }
  },
  async councilStats() {
    const out = []
    db.councils.forEach((c) => db.stages.forEach((s) => out.push({ council_id: c.id, council_name: c.name, stage_id: s.id, stage_name: s.name,
      cases_count: db.cases.filter((k) => k.council_id === c.id && k.stage_id === s.id).length })))
    return wait(out)
  },
  async accessLog() {
    return wait(db.log.map((l) => {
      const p = db.profiles.find((x) => x.id === l.user_id); const c = db.councils.find((x) => x.id === l.council_id)
      return { id: l.id, at: l.at, action: l.action, case_no: l.case_no, council_name: c?.name, priest_title: p?.title, priest_name: p?.full_name }
    }))
  },
}
