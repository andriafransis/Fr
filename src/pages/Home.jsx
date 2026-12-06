import { useMemo } from 'react'
import Icon from '../components/Icon'
import CaseCard from '../components/CaseCard'
import { SkelPage, ErrorBox, Empty, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { fmtDay, fmtTime, isOverdue, SESSION_TYPES, caseLabel } from '../lib/format'

export default function Home() {
  const { me, council, stages, stageById } = useApp()
  const { data, loading, error, reload } = useAsync(async () => {
    const from = new Date(); from.setHours(0, 0, 0, 0)
    const to = new Date(from); to.setDate(to.getDate() + 14)
    const [cases, sessions] = await Promise.all([
      api.listCases(council.id),
      api.upcomingSessions(council.id, from.toISOString(), to.toISOString()),
    ])
    return { cases, sessions }
  }, [council.id])

  const stats = useMemo(() => {
    if (!data) return null
    const open = data.cases.filter((c) => !stageById(c.stage_id)?.is_closed)
    const soon = new Date(); soon.setDate(soon.getDate() + 3)
    const follow = open.filter((c) => c.next_step_date && (isOverdue(c.next_step_date) || new Date(c.next_step_date) <= soon))
      .sort((a, b) => a.next_step_date.localeCompare(b.next_step_date))
    const week = new Date(); week.setDate(week.getDate() + 7)
    return {
      open: open.length,
      urgent: open.filter((c) => c.priority !== 'normal').length,
      week: data.sessions.filter((s) => new Date(s.session_date) <= week).length,
      late: open.filter((c) => isOverdue(c.next_step_date)).length,
      follow,
      byStage: stages.filter((s) => s.is_active).map((s) => ({ ...s, n: data.cases.filter((c) => c.stage_id === s.id).length })),
      recent: data.cases.slice(0, 4),
    }
  }, [data, stages, stageById])

  const hello = me.title ? `سلام ونعمة يا ${me.title === 'الأنبا' ? 'سيدنا' : 'أبونا'} ${me.full_name.split(' ')[0]}` : `أهلاً ${me.full_name}`
  const isHead = council.my_role === 'head'

  return (
    <div className="page">
      <section className="hero">
        <div>
          <div className="hero-hello">{hello}</div>
          <div className="hero-sub">{council.name}{isHead && ' — رئيس المجلس'}{council.my_role === 'admin' && ' — عرض السوبر أدمن (كل الحالات)'}</div>
        </div>
        <button className="btn btn-light" onClick={() => go('/cases/new')}><Icon name="plus" /> حالة جديدة</button>
      </section>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <SkelPage /> : stats && (
        <>
          <div className="stats">
            <button className="stat" onClick={() => go('/cases')}>
              <span className="stat-ic"><Icon name="folder" /></span>
              <b>{stats.open}</b><span>ملف مفتوح</span>
            </button>
            <button className="stat s-red" onClick={() => go('/cases?prio=urgent')}>
              <span className="stat-ic"><Icon name="alert" /></span>
              <b>{stats.urgent}</b><span>عاجل</span>
            </button>
            <button className="stat s-blue" onClick={() => go('/agenda')}>
              <span className="stat-ic"><Icon name="calendar" /></span>
              <b>{stats.week}</b><span>جلسة الأسبوع ده</span>
            </button>
            <button className="stat s-amber" onClick={() => go('/cases?late=1')}>
              <span className="stat-ic"><Icon name="clock" /></span>
              <b>{stats.late}</b><span>خطوة متأخرة</span>
            </button>
          </div>

          <section className="card">
            <div className="card-h"><h2>الحالات حسب المرحلة</h2></div>
            <div className="stage-bars">
              {stats.byStage.map((s) => (
                <button key={s.id} className="stage-bar" style={{ '--c': s.color }} onClick={() => go('/cases?stage=' + s.id)}>
                  <span className="sb-name">{s.name}</span>
                  <span className="sb-track"><i style={{ width: `${s.n && data.cases.length ? Math.max(4, (s.n / data.cases.length) * 100) : 0}%` }} /></span>
                  <b>{s.n}</b>
                </button>
              ))}
            </div>
          </section>

          <div className="grid2">
            <section className="card">
              <div className="card-h">
                <h2><Icon name="calendar" size={18} /> المواعيد الجاية</h2>
                <button className="link" onClick={() => go('/agenda')}>الكل</button>
              </div>
              {data.sessions.length === 0 ? <p className="muted pad">مفيش جلسات متحددة في الأسبوعين الجايين.</p> : (
                <div className="list">
                  {data.sessions.slice(0, 5).map((s) => (
                    <button key={s.id} className="list-i" onClick={() => go(`/case/${s.case_id}?tab=sessions`)}>
                      <span className="date-badge">
                        <b>{new Date(s.session_date).getDate()}</b>
                        <small>{new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(new Date(s.session_date))}</small>
                      </span>
                      <span className="grow">
                        <b>{caseLabel(s.cs)}</b>
                        <small className="muted">{SESSION_TYPES[s.session_type]} · {fmtDay(s.session_date)} · {fmtTime(s.session_date)}</small>
                      </span>
                      <Icon name="chev" size={16} />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="card">
              <div className="card-h"><h2><Icon name="step" size={18} /> محتاجة متابعة</h2></div>
              {stats.follow.length === 0 ? <p className="muted pad">مفيش خطوات متأخرة أو قريبة. ربنا يبارك 🙏</p> : (
                <div className="cards-col">{stats.follow.slice(0, 4).map((c) => <CaseCard key={c.id} c={c} />)}</div>
              )}
            </section>
          </div>

          <section>
            <div className="sec-h">
              <h2>آخر الملفات اللي اتحدّثت</h2>
              <button className="link" onClick={() => go('/cases')}>كل الحالات</button>
            </div>
            {stats.recent.length === 0 ? (
              <Empty icon="folder" title="لسه مفيش حالات" text="ابدأ بإضافة أول حالة، وهتظهر هنا ليك وللآباء اللي تشاركهم فيها بس."
                action={<button className="btn btn-primary" onClick={() => go('/cases/new')}><Icon name="plus" /> إضافة حالة</button>} />
            ) : <div className="cards-grid">{stats.recent.map((c) => <CaseCard key={c.id} c={c} />)}</div>}
          </section>
        </>
      )}
    </div>
  )
}
