import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { SkelCards, ErrorBox, PageHead, Empty, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { fmtDay, fmtTime, SESSION_TYPES, caseLabel, relDays } from '../lib/format'

const pad = (n) => String(n).padStart(2, '0')
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` }
const WD = ['سبت', 'أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة']
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export default function Agenda() {
  const { council, stageById } = useApp()
  const [view, setView] = useState('list')
  const [range, setRange] = useState(30)
  const [month, setMonth] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d })
  const [sel, setSel] = useState(() => dayKey(new Date()))
  const { data, loading, error, reload } = useAsync(async () => {
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 60)
    const [sessions, cases] = await Promise.all([api.upcomingSessions(council.id, from.toISOString()), api.listCases(council.id)])
    return { sessions, cases }
  }, [council.id])

  const { all, byDay } = useMemo(() => {
    if (!data) return { all: [], byDay: new Map() }
    const items = []
    data.sessions.forEach((s) => items.push({ kind: 'session', id: s.id, date: s.session_date, case_id: s.case_id, label: caseLabel(s.cs), what: SESSION_TYPES[s.session_type], place: s.place, time: fmtTime(s.session_date) }))
    data.cases.forEach((c) => {
      if (!c.next_step_date || stageById(c.stage_id)?.is_closed) return
      items.push({ kind: 'step', id: 'n' + c.id, date: c.next_step_date, case_id: c.id, label: caseLabel(c), what: c.next_step || 'خطوة متابعة' })
    })
    items.sort((a, b) => String(a.date).localeCompare(String(b.date)))
    const m = new Map()
    items.forEach((i) => { const k = dayKey(i.date); if (!m.has(k)) m.set(k, []); m.get(k).push(i) })
    return { all: items, byDay: m }
  }, [data, stageById])

  const today = new Date(); today.setHours(0, 0, 0, 0)
  const pastDue = all.filter((i) => i.kind === 'session' && new Date(i.date) < today)
  const end = new Date(today); end.setDate(end.getDate() + range)
  const days = [...byDay.entries()].filter(([k]) => { const d = new Date(k); return d >= today && d <= end })
    .map(([k, items]) => [k, items.filter((i) => !(i.kind === 'session' && new Date(i.date) < today))])

  // شبكة الشهر (الأسبوع بيبدأ السبت)
  const grid = useMemo(() => {
    const first = new Date(month)
    const offset = (first.getDay() + 1) % 7
    const start = new Date(first); start.setDate(1 - offset)
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
  }, [month])
  const moveMonth = (n) => setMonth((m) => { const d = new Date(m); d.setMonth(d.getMonth() + n); return d })

  return (
    <div className="page">
      <PageHead title="المواعيد" sub="الجلسات والخطوات الجاية في ملفاتك"
        actions={<button className="btn btn-ghost" onClick={() => go('/agenda/council/print')}><Icon name="print" size={18} /> <span className="hide-sm">جدول أعمال المجلس</span></button>} />
      <div className="row-between">
        <div className="seg">
          <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><Icon name="list" size={15} /> قائمة</button>
          <button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}><Icon name="calendar" size={15} /> شهر</button>
        </div>
        {view === 'list' && (
          <div className="seg">
            {[[7, 'أسبوع'], [30, 'شهر'], [90, '3 شهور']].map(([v, l]) => (
              <button key={v} className={range === v ? 'on' : ''} onClick={() => setRange(v)}>{l}</button>
            ))}
          </div>
        )}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <SkelCards n={3} /> : view === 'month' ? (
        <>
          <section className="card cal">
            <div className="cal-h">
              <button className="icon-btn" onClick={() => moveMonth(-1)} aria-label="الشهر اللي فات"><Icon name="back" /></button>
              <h2>{MONTHS[month.getMonth()]} {month.getFullYear()}</h2>
              <button className="icon-btn" onClick={() => moveMonth(1)} aria-label="الشهر الجاي"><Icon name="chev" /></button>
            </div>
            <div className="cal-grid">
              {WD.map((w) => <span key={w} className="cal-wd">{w}</span>)}
              {grid.map((d) => {
                const k = dayKey(d), its = byDay.get(k) || []
                const cls = ['cal-d', d.getMonth() !== month.getMonth() && 'out', k === dayKey(today) && 'today', k === sel && 'sel'].filter(Boolean).join(' ')
                return (
                  <button key={k} className={cls} onClick={() => setSel(k)}>
                    <span>{d.getDate()}</span>
                    {its.length > 0 && <i className="cal-dots">{its.slice(0, 3).map((x) => <b key={x.id} className={"d-" + x.kind} />)}</i>}
                  </button>
                )
              })}
            </div>
            <button className="link small mt" onClick={() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); setMonth(d); setSel(dayKey(new Date())) }}>النهارده</button>
          </section>
          <section className="agenda-day">
            <h3><span>{fmtDay(sel)}</span><small>{relDays(sel)}</small></h3>
            {(byDay.get(sel) || []).length === 0 ? <p className="muted pad">مفيش مواعيد في اليوم ده.</p>
              : <div className="list card">{byDay.get(sel).map((i) => <AgendaItem key={i.id} i={i} />)}</div>}
          </section>
        </>
      ) : (
        <>
          {pastDue.length > 0 && (
            <section className="card warn-card">
              <div className="card-h"><h2><Icon name="alert" size={18} /> جلسات فاتت ولسه متسجّلتش</h2></div>
              <p className="muted small">افتح الجلسة وسجّل اللي حصل فيها أو غيّر حالتها.</p>
              <div className="list">{pastDue.map((i) => <AgendaItem key={i.id} i={i} />)}</div>
            </section>
          )}
          {days.length === 0 ? <Empty icon="calendar" title="مفيش مواعيد" text="مفيش جلسات أو خطوات متحددة في الفترة دي." /> : (
            days.map(([k, items]) => items.length > 0 && (
              <section key={k} className="agenda-day">
                <h3><span>{fmtDay(k)}</span><small>{relDays(k)}</small></h3>
                <div className="list card">{items.map((i) => <AgendaItem key={i.id} i={i} />)}</div>
              </section>
            ))
          )}
        </>
      )}
    </div>
  )
}

function AgendaItem({ i }) {
  return (
    <button className="list-i" onClick={() => go(`/case/${i.case_id}${i.kind === 'session' ? '?tab=sessions' : ''}`)}>
      <span className={'ag-ic ' + i.kind}><Icon name={i.kind === 'session' ? 'calendar' : 'step'} size={18} /></span>
      <span className="grow">
        <b>{i.label}</b>
        <small className="muted">{i.what}{i.time ? ` · ${i.time}` : ''}{i.place ? ` · ${i.place}` : ''}</small>
      </span>
      <Icon name="chev" size={16} />
    </button>
  )
}
