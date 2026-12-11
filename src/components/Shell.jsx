import { useState } from 'react'
import Icon from './Icon'
import { Modal, useOnline } from './ui'
import InstallBanner from './InstallBanner'
import Bell from './Bell'
import QuickSearch from './QuickSearch'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { priestName } from '../lib/format'

export default function Shell({ route, children }) {
  const { me, settings, council, councils, setCouncilId, signOut, privacy, setPrivacy } = useApp()
  const [pick, setPick] = useState(false)
  const online = useOnline()
  const p = route.path
  const hasCouncil = !!council

  const nav = [
    hasCouncil && { to: '/', icon: 'home', label: 'الرئيسية', on: p === '/' },
    hasCouncil && { to: '/cases', icon: 'folder', label: 'الحالات', on: p === '/cases' || p.startsWith('/case/') },
    hasCouncil && { to: '/cases/new', icon: 'plus', label: 'حالة جديدة', fab: true },
    hasCouncil && { to: '/agenda', icon: 'calendar', label: 'المواعيد', on: p === '/agenda' },
    hasCouncil && { to: '/reports', icon: 'chart', label: 'التقارير', on: p === '/reports', side: true },
    me.is_super_admin && { to: '/admin', icon: 'shield', label: 'الإدارة', on: p.startsWith('/admin') || (!hasCouncil && p === '/') },
    { to: '/settings', icon: 'settings', label: 'حسابي', on: p === '/settings' },
    { to: '/help', icon: 'help', label: 'دليل الاستخدام', on: p === '/help', side: true },
  ].filter(Boolean)

  if (p.endsWith('/print')) return <main className="print-host">{children}</main>

  const roleLabel = me.is_super_admin ? 'سوبر أدمن'
    : council?.my_role === 'head' ? 'رئيس المجلس' : 'عضو المجلس'

  const Brand = (
    <div className="brand" onClick={() => go(hasCouncil ? '/' : '/admin')}>
      <span className="brand-mark"><Icon name="cross" size={18} stroke={2} /></span>
      <span className="brand-t">
        <b>{settings?.app_name || 'منظومة المجلس'}</b>
        <small>{settings?.app_subtitle || '(المجلس الملّي)'}</small>
      </span>
    </div>
  )

  const CouncilPill = hasCouncil && (
    <button className={'council-pill' + (councils.length > 1 ? ' can' : '')}
      onClick={() => councils.length > 1 && setPick(true)} title="المجلس الحالي">
      <Icon name="layers" size={15} />
      <span>{council.name}</span>
      {councils.length > 1 && <Icon name="down" size={14} />}
    </button>
  )

  return (
    <div className="shell">
      {/* القائمة الجانبية — للكمبيوتر */}
      <aside className="sidenav">
        {Brand}
        {hasCouncil && (
          <button className="side-new" onClick={() => go('/cases/new')}>
            <Icon name="plus" size={20} stroke={2.2} /> حالة جديدة
          </button>
        )}
        <nav className="side-links">
          {nav.filter((n) => !n.fab).map((n) => (
            <button key={n.to} className={'side-i' + (n.on ? ' on' : '')} onClick={() => go(n.to)}>
              <Icon name={n.icon} size={20} /> <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <span className="avatar sm">{me.full_name.charAt(0)}</span>
            <span className="grow">
              <b>{priestName(me)}</b>
              <small>{roleLabel}</small>
            </span>
            <button className="icon-btn" title="تسجيل خروج" onClick={() => signOut(true)}><Icon name="logout" size={18} /></button>
          </div>
          {settings?.credit && <div className="credit">{settings.credit}</div>}
        </div>
      </aside>

      <div className="shell-body">
        <header className="topbar">
          <div className="topbar-brand">{Brand}</div>
          {CouncilPill}
          <QuickSearch />
          <button className={'bell' + (privacy ? ' priv-on' : '')} onClick={() => setPrivacy(!privacy)}
            title={privacy ? 'وضع الخصوصية شغّال — الأسماء مخفية' : 'وضع الخصوصية (إخفاء الأسماء)'} aria-pressed={privacy}>
            <Icon name={privacy ? 'eyeoff' : 'eye'} size={19} />
          </button>
          <Bell routeKey={p} />
        </header>

        {privacy && <div className="priv-bar"><Icon name="eyeoff" size={15} /> وضع الخصوصية شغّال — الأسماء ظاهرة حروف أولى بس</div>}
        {!online && (
          <div className="offline-bar">
            <Icon name="alert" size={16} /> مفيش اتصال بالإنترنت — أي حفظ هيفشل لحد ما النت يرجع
          </div>
        )}

        <main className="main">
          <InstallBanner />
          {children}
        </main>
      </div>

      {/* الشريط السفلي — للموبايل */}
      <nav className="bottomnav">
        {nav.filter((n) => !n.side).map((n) => (
          <button key={n.to} className={'nav-i' + (n.on ? ' on' : '') + (n.fab ? ' fab' : '')} onClick={() => go(n.to)}>
            <span className="nav-ic"><Icon name={n.icon} size={n.fab ? 24 : 21} stroke={n.fab ? 2.4 : 1.8} /></span>
            <span className="nav-l">{n.label}</span>
          </button>
        ))}
      </nav>

      <Modal open={pick} title="اختار المجلس" onClose={() => setPick(false)}>
        <div className="list">
          {councils.map((c) => (
            <button key={c.id} className={'list-i' + (c.id === council?.id ? ' on' : '')}
              onClick={() => { setPick(false); setCouncilId(c.id) }}>
              <Icon name="layers" />
              <span className="grow">
                <b>{c.name}</b>
                <small className="muted">{[c.diocese, c.meeting_day && `يوم ${c.meeting_day}`].filter(Boolean).join(' — ')}</small>
              </span>
              {c.my_role === 'head' && <span className="chip chip-gold">رئيس المجلس</span>}
              {c.my_role === 'admin' && <span className="chip">سوبر أدمن</span>}
            </button>
          ))}
        </div>
        <p className="muted small mt">مسجّل باسم: {priestName(me)}</p>
      </Modal>
    </div>
  )
}
