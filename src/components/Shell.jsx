import { useState } from 'react'
import Icon from './Icon'
import { Modal } from './ui'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { priestName } from '../lib/format'

export default function Shell({ route, children }) {
  const { me, settings, council, councils, setCouncilId } = useApp()
  const [pick, setPick] = useState(false)
  const p = route.path
  const hasCouncil = !!council

  const nav = [
    hasCouncil && { to: '/', icon: 'home', label: 'الرئيسية', on: p === '/' },
    hasCouncil && { to: '/cases', icon: 'folder', label: 'الحالات', on: p === '/cases' || p.startsWith('/case/') },
    hasCouncil && { to: '/cases/new', icon: 'plus', label: 'حالة جديدة', fab: true },
    hasCouncil && { to: '/agenda', icon: 'calendar', label: 'المواعيد', on: p === '/agenda' },
    me.is_super_admin && { to: '/admin', icon: 'shield', label: 'الإدارة', on: p.startsWith('/admin') || (!hasCouncil && p === '/') },
    { to: '/settings', icon: 'settings', label: 'حسابي', on: p === '/settings' },
  ].filter(Boolean)

  if (p.endsWith('/print')) return <main className="print-host">{children}</main>

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand" onClick={() => go(hasCouncil ? '/' : '/admin')}>
          <span className="brand-mark"><Icon name="cross" size={18} stroke={2} /></span>
          <span className="brand-t">
            <b>{settings?.app_name || 'منظومة المجلس'}</b>
            <small>{settings?.app_subtitle || '(المجلس الملّي)'}</small>
          </span>
        </div>
        {hasCouncil && (
          <button className={'council-pill' + (councils.length > 1 ? ' can' : '')}
            onClick={() => councils.length > 1 && setPick(true)} title="المجلس الحالي">
            <Icon name="layers" size={15} />
            <span>{council.name}</span>
            {councils.length > 1 && <Icon name="down" size={14} />}
          </button>
        )}
      </header>

      <main className="main">{children}</main>

      <nav className="bottomnav">
        {nav.map((n) => (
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
