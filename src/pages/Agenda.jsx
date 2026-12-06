import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { Spinner, ErrorBox, PageHead, Empty, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { fmtDay, fmtTime, SESSION_TYPES, caseLabel, relDays } from '../lib/format'

const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

export default function Agenda() {
  const { council, stageById } = useApp()
  const [range, setRange] = useState(30)
  const { data, loading, error, reload } = useAsync(async () => {
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 30)
    const [sessions, cases] = await Promise.all([api.upcomingSessions(council.id, from.toISOString()), api.listCases(council.id)])
    return { sessions, cases }
  }, [council.id])

  const { pastDue, days } = useMemo(() => {
    if (!data) return { pastDue: [], days: [] }
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const end = new Date(today); end.setDate(end.getDate() + range)
    const items = []
    const pastDue = []
    data.sessions.forEach((s) => {
      const d = new Date(s.session_date)
      const it = { kind: 'session', id: s.id, date: s.session_date, case_id: s.case_id, label: caseLabel(s.cs), what: SESSION_TYPES[s.session_type], place: s.place, time: fmtTime(s.session_date) }
      if (d < today) pastDue.push(it)
      else if (d <= end) items.push(it)
    })
    data.cases.forEach((c) => {
      if (!c.next_step_date || stageById(c.stage_id)?.is_closed) return
      const d = new Date(c.next_step_date)
      if (d >= today && d <= end) items.push({ kind: 'step', id: 'n' + c.id, date: c.next_step_date, case_id: c.id, label: caseLabel(c), what: c.next_step || 'خطوة متابعة' })
    })
    items.sort((a, b) => String(a.date).localeCompare(String(b.date)))
    const map = new Map()
    items.forEach((i) => { const k = dayKey(i.date); if (!map.has(k)) map.set(k, []); map.get(k).push(i) })
    return { pastDue, days: [...map.entries()] }
  }, [data, range, stageById])

  return (
    <div className="page">
      <PageHead title="المواعيد" sub="الجلسات والخطوات الجاية في ملفاتك" />
      <div className="seg mb">
        {[[7, 'أسبوع'], [30, 'شهر'], [90, '3 شهور']].map(([v, l]) => (
          <button key={v} className={range === v ? 'on' : ''} onClick={() => setRange(v)}>{l}</button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : (
        <>
          {pastDue.length > 0 && (
            <section className="card warn-card">
              <div className="card-h"><h2><Icon name="alert" size={18} /> جلسات فاتت ولسه متسجّلتش</h2></div>
              <p className="muted small">افتح الجلسة وسجّل اللي حصل فيها أو غيّر حالتها.</p>
              <div className="list">
                {pastDue.map((i) => <AgendaItem key={i.id} i={i} />)}
              </div>
            </section>
          )}
          {days.length === 0 ? <Empty icon="calendar" title="مفيش مواعيد" text="مفيش جلسات أو خطوات متحددة في الفترة دي." /> : (
            days.map(([k, items]) => (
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
