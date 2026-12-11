import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './lib/api'
import { AppCtx } from './lib/store'
import { useRoute, match, go } from './lib/router'
import { hasPin, clearLock } from './lib/lock'
import { Spinner, Toasts } from './components/ui'
import Shell from './components/Shell'
import Login from './pages/Login'
import LockScreen, { SetupPin } from './pages/Lock'
import ForcePassword from './pages/ForcePassword'
import Home from './pages/Home'
import Cases from './pages/Cases'
import CaseForm from './pages/CaseForm'
import CaseView from './pages/CaseView'
import CasePrint from './pages/CasePrint'
import Agenda from './pages/Agenda'
import Reports from './pages/Reports'
import Help from './pages/Help'
import { SessionMinutes, Pledge, CouncilAgenda } from './pages/Docs'
import { setPrivacyMode } from './lib/format'
import Settings from './pages/Settings'
import AdminHome from './pages/admin/AdminHome'
import AdminCouncils from './pages/admin/AdminCouncils'
import AdminPriests from './pages/admin/AdminPriests'
import AdminLookups from './pages/admin/AdminLookups'
import AdminLog from './pages/admin/AdminLog'
import AdminSettings from './pages/admin/AdminSettings'

const COUNCIL_KEY = 'majlis-council'

export default function App() {
  const route = useRoute()
  const [boot, setBoot] = useState(true)
  const [session, setSession] = useState(null)
  const [me, setMe] = useState(null)
  const [meError, setMeError] = useState(null)
  const [settings, setSettings] = useState(null)
  const [stages, setStages] = useState([])
  const [ptypes, setPtypes] = useState([])
  const [councilId, setCouncilIdState] = useState(() => { try { return localStorage.getItem(COUNCIL_KEY) } catch { return null } })
  const [locked, setLocked] = useState(true)
  const [toasts, setToasts] = useState([])
  const [, rerender] = useState(0)
  const [privacy, setPrivacyState] = useState(() => { try { return localStorage.getItem('majlis-privacy') === '1' } catch { return false } })
  setPrivacyMode(privacy)
  const setPrivacy = useCallback((v) => {
    setPrivacyMode(v); setPrivacyState(v)
    try { localStorage.setItem('majlis-privacy', v ? '1' : '0') } catch { /* */ }
  }, [])
  const lastActive = useRef(Date.now())

  const toast = useCallback((text, type = 'ok') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, text, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const loadLookups = useCallback(async () => {
    const [s, p] = await Promise.all([api.getStages(), api.getProblemTypes()])
    setStages(s || []); setPtypes(p || [])
  }, [])

  const loadMe = useCallback(async () => {
    try {
      setMeError(null)
      const m = await api.getMe()
      if (!m) { setMeError('الحساب ده مش متسجّل في المنظومة. كلّم المسؤول.'); setMe(null); return }
      if (!m.is_active) { setMeError('الحساب ده موقوف. كلّم المسؤول.'); setMe(null); return }
      setMe(m)
      await loadLookups()
    } catch (e) { setMeError(e.message) }
  }, [loadLookups])

  // تحميل أول مرة + متابعة حالة الدخول
  useEffect(() => {
    let alive = true
    ;(async () => {
      try { setSettings(await api.getSettings()) } catch { /* الإعدادات اختيارية */ }
      const s = await api.getSession().catch(() => null)
      if (!alive) return
      setSession(s)
      if (s) await loadMe()
      setBoot(false)
    })()
    const off = api.onAuthChange((s) => {
      setSession(s)
      if (!s) { setMe(null); setLocked(true) }
    })
    return () => { alive = false; off() }
  }, [loadMe])

  // المجلس الحالي
  const councils = me?.councils || []
  const council = councils.find((c) => c.id === councilId) || councils[0] || null
  useEffect(() => {
    if (council && council.id !== councilId) setCouncilIdState(council.id)
  }, [council, councilId])
  const setCouncilId = (id) => {
    setCouncilIdState(id)
    try { localStorage.setItem(COUNCIL_KEY, id) } catch { /* */ }
    go('/', { replace: true })
  }

  // القفل التلقائي
  const lockMinutes = settings?.auto_lock_minutes || 5
  useEffect(() => {
    if (!me) return
    const bump = () => { lastActive.current = Date.now() }
    const check = () => {
      if (Date.now() - lastActive.current > lockMinutes * 60000 && hasPin(me.id)) setLocked(true)
    }
    let hiddenAt = 0
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        check()
        if (hiddenAt && Date.now() - hiddenAt > 30000) window.dispatchEvent(new Event('majlis:refresh'))
      } else { lastActive.current = Date.now(); hiddenAt = Date.now() }
    }
    const onOnline = () => window.dispatchEvent(new Event('majlis:refresh'))
    window.addEventListener('online', onOnline)
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    document.addEventListener('visibilitychange', onVis)
    const t = setInterval(check, 15000)
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump))
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', onOnline)
      clearInterval(t)
    }
  }, [me, lockMinutes])

  const signOut = useCallback(async (wipeLock = false) => {
    if (wipeLock && me) clearLock(me.id)
    await api.signOut()
    setMe(null); setLocked(true)
    go('/', { replace: true })
  }, [me])

  const ctx = useMemo(() => ({
    me, settings, setSettings, stages, ptypes, loadLookups, council, councils, setCouncilId,
    toast, signOut, reloadMe: loadMe, privacy, setPrivacy,
    stageById: (id) => stages.find((s) => s.id === id),
    ptypeById: (id) => ptypes.find((p) => p.id === id),
  }), [me, settings, stages, ptypes, loadLookups, council, councils, toast, signOut, loadMe, privacy, setPrivacy])

  useEffect(() => {
    if (settings?.app_name) document.title = `${settings.app_name} ${settings.app_subtitle || ''}`.trim()
  }, [settings])

  let screen
  if (!api.configured) screen = <NotConfigured />
  else if (boot) screen = <div className="center-screen"><Spinner /></div>
  else if (!session) screen = <Login settings={settings} onDone={async () => { setSession(await api.getSession()); await loadMe(); setLocked(false); go('/', { replace: true }) }} />
  else if (meError) screen = (
    <div className="center-screen">
      <div className="card narrow">
        <p className="alert alert-err">{meError}</p>
        <button className="btn btn-primary block" onClick={() => signOut()}>تسجيل خروج</button>
      </div>
    </div>
  )
  else if (!me) screen = <div className="center-screen"><Spinner /></div>
  else if (me.must_change_password) screen = (
    <ForcePassword me={me} onLogout={() => signOut()}
      onDone={async () => { toast('اتغيّرت كلمة السر'); await loadMe() }} />
  )
  else if (!hasPin(me.id)) screen = <SetupPin me={me} onDone={() => { setLocked(false); lastActive.current = Date.now(); rerender((n) => n + 1) }} />
  else if (locked) screen = (
    <LockScreen me={me} settings={settings}
      onUnlock={() => { setLocked(false); lastActive.current = Date.now() }}
      onForceLogout={() => signOut(true)} />
  )
  else screen = <Shell route={route}>{renderRoute(route, me, council)}</Shell>

  return (
    <AppCtx.Provider value={ctx}>
      {screen}
      <Toasts items={toasts} />
    </AppCtx.Provider>
  )
}

function renderRoute(route, me, council) {
  const p = route.path
  let m
  const isAdmin = me.is_super_admin

  if (p.startsWith('/admin')) {
    if (!isAdmin) return <NoAccess />
    if (p === '/admin') return <AdminHome />
    if (p === '/admin/councils') return <AdminCouncils />
    if (p === '/admin/priests') return <AdminPriests />
    if (p === '/admin/lookups') return <AdminLookups />
    if (p === '/admin/log') return <AdminLog />
    if (p === '/admin/settings') return <AdminSettings />
  }
  if (p === '/settings') return <Settings />
  if (p === '/help') return <Help />

  if (!council) {
    if (isAdmin && p === '/') return <AdminHome />
    return <NoCouncil />
  }
  if (p === '/') return <Home key={council.id} />
  if (p === '/cases') return <Cases key={council.id} query={route.query} />
  if (p === '/cases/new') return <CaseForm key="new" />
  if (p === '/agenda') return <Agenda key={council.id} />
  if (p === '/reports') return <Reports key={council.id} />
  if ((m = match('/case/:id/edit', p))) return <CaseForm key={'e' + m.id} id={m.id} />
  if ((m = match('/case/:id/print', p))) return <CasePrint id={m.id} />
  if ((m = match('/case/:id/session/:sid/print', p))) return <SessionMinutes caseId={m.id} sessionId={m.sid} />
  if ((m = match('/case/:id/pledge/print', p))) return <Pledge caseId={m.id} />
  if (p === '/agenda/council/print') return <CouncilAgenda />
  if ((m = match('/case/:id', p))) return <CaseView key={m.id} id={m.id} tab={route.query.tab} />
  return <NotFound />
}

function NotConfigured() {
  return (
    <div className="center-screen">
      <div className="card narrow">
        <h2>البرنامج لسه مش مربوط بـ Supabase</h2>
        <p className="muted mt">افتح الملف <b dir="ltr">src/lib/config.js</b> وحط فيه:</p>
        <ul className="muted">
          <li><b dir="ltr">SUPABASE_URL</b> — من Supabase ← Project Settings ← API ← Project URL</li>
          <li><b dir="ltr">SUPABASE_ANON_KEY</b> — من نفس الصفحة ← anon public key</li>
        </ul>
        <p className="muted">وبعدين ارفع التعديل على GitHub، وهيتنشر لوحده.</p>
      </div>
    </div>
  )
}

function NoCouncil() {
  return (
    <div className="card narrow center-text">
      <h2>مفيش مجلس مضاف عليه حسابك</h2>
      <p className="muted">المسؤول لازم يضيفك كعضو في المجلس عشان تقدر تشوف وتضيف حالات.</p>
    </div>
  )
}
function NoAccess() { return <div className="card narrow center-text"><h2>مش مسموح</h2><p className="muted">الصفحة دي للسوبر أدمن فقط.</p></div> }
function NotFound() {
  return (
    <div className="card narrow center-text">
      <h2>الصفحة مش موجودة</h2>
      <button className="btn btn-primary" onClick={() => go('/', { replace: true })}>الرئيسية</button>
    </div>
  )
}
