import { useEffect, useState } from 'react'
import Icon from './Icon'
import { Modal } from './ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { caseLabel, fmtTime, fmtShortDate, relDays, isOverdue, SESSION_TYPES } from '../lib/format'

// جرس التنبيهات: جلسات النهارده وبكره، الخطوات المتأخرة، وطلبات كلمة السر للسوبر أدمن
export default function Bell({ routeKey }) {
  const { council, me, stageById } = useApp()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      const out = []
      try {
        if (council) {
          const from = new Date(); from.setHours(0, 0, 0, 0)
          const to = new Date(from); to.setDate(to.getDate() + 2)
          const [sessions, cases] = await Promise.all([
            api.upcomingSessions(council.id, from.toISOString(), to.toISOString()),
            api.listCases(council.id),
          ])
          sessions.forEach((s) => out.push({
            id: 's' + s.id, kind: 'session', to: `/case/${s.case_id}?tab=sessions`,
            title: `${SESSION_TYPES[s.session_type]} — ${caseLabel(s.cs)}`,
            sub: `${relDays(s.session_date)} الساعة ${fmtTime(s.session_date)}`,
          }))
          cases.filter((c) => c.next_step_date && isOverdue(c.next_step_date) && !stageById(c.stage_id)?.is_closed)
            .forEach((c) => out.push({
              id: 'n' + c.id, kind: 'late', to: `/case/${c.id}`,
              title: `${c.next_step || 'خطوة متابعة'} — ${caseLabel(c)}`,
              sub: `كان ميعادها ${fmtShortDate(c.next_step_date)} (${relDays(c.next_step_date)})`,
            }))
        }
        if (me.is_super_admin) {
          const reqs = await api.listPasswordRequests().catch(() => [])
          reqs.forEach((r) => out.push({
            id: 'r' + r.id, kind: 'pw', to: '/admin/priests',
            title: `طلب كلمة سر جديدة — ${r.profile?.title || ''} ${r.profile?.full_name || ''}`,
            sub: r.note || 'نسي كلمة السر',
          }))
        }
      } catch { /* التنبيهات مش لازم توقف البرنامج */ }
      if (alive) setItems(out)
    }
    load()
    const t = setInterval(load, 120000)
    return () => { alive = false; clearInterval(t) }
  }, [council?.id, me.is_super_admin, routeKey, stageById]) // eslint-disable-line

  const IC = { session: 'calendar', late: 'clock', pw: 'key' }
  return (
    <>
      <button className="bell" onClick={() => setOpen(true)} aria-label="التنبيهات">
        <Icon name="bell" size={20} />
        {items.length > 0 && <em>{items.length > 9 ? '9+' : items.length}</em>}
      </button>
      <Modal open={open} title="التنبيهات" onClose={() => setOpen(false)}>
        {items.length === 0 ? (
          <div className="center-text pad"><div className="empty-ic"><Icon name="check" size={28} /></div><p className="muted">مفيش حاجة محتاجة انتباهك دلوقتي.</p></div>
        ) : (
          <div className="list">
            {items.map((i) => (
              <button key={i.id} className="list-i" onClick={() => { setOpen(false); go(i.to) }}>
                <span className={'ntf-ic ' + i.kind}><Icon name={IC[i.kind]} size={18} /></span>
                <span className="grow"><b>{i.title}</b><small className="muted">{i.sub}</small></span>
                <Icon name="chev" size={16} />
              </button>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
