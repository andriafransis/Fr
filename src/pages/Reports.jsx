import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { PageHead, ErrorBox, SkelPage, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { downloadCSV } from '../lib/export'
import { caseLabel, fmtDate, priestName, PRIORITY } from '../lib/format'

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const RANGES = [[3, '3 شهور'], [6, '6 شهور'], [12, 'سنة'], [0, 'الكل']]

export default function Reports() {
  const { council, stages, ptypes, stageById, ptypeById, me, settings } = useApp()
  const [range, setRange] = useState(12)
  const { data, loading, error, reload } = useAsync(async () => {
    const [cases, priests] = await Promise.all([api.listCases(council.id), api.councilPriests(council.id)])
    return { cases, priests }
  }, [council.id])

  const r = useMemo(() => {
    if (!data) return null
    const since = range ? (() => { const d = new Date(); d.setMonth(d.getMonth() - range); return d })() : null
    const all = data.cases
    const inRange = since ? all.filter((c) => new Date(c.created_at) >= since || (c.closed_at && new Date(c.closed_at) >= since)) : all
    const isClosed = (c) => !!stageById(c.stage_id)?.is_closed
    const open = all.filter((c) => !isClosed(c))
    const closedInRange = inRange.filter(isClosed)
    const reconStage = stages.find((s) => /صلح/.test(s.name) && s.is_closed)
    const reconciled = closedInRange.filter((c) => c.stage_id === reconStage?.id)
    const durations = closedInRange.filter((c) => c.closed_at).map((c) => (new Date(c.closed_at) - new Date(c.created_at)) / 86400000)
    const avgDays = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null

    // آخر 12 شهر: مفتوحة ومقفولة
    const months = []
    const n = range && range < 12 ? range : 12
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i)
      const y = d.getFullYear(), m = d.getMonth()
      const inMonth = (iso) => { if (!iso) return false; const x = new Date(iso); return x.getFullYear() === y && x.getMonth() === m }
      months.push({ label: MONTHS[m], opened: all.filter((c) => inMonth(c.created_at)).length, closed: all.filter((c) => inMonth(c.closed_at)).length })
    }
    const maxM = Math.max(1, ...months.flatMap((x) => [x.opened, x.closed]))

    const byType = ptypes.map((t) => ({ ...t, n: inRange.filter((c) => c.problem_type_ids?.includes(t.id)).length })).filter((t) => t.n).sort((a, b) => b.n - a.n)
    const byStage = stages.map((s) => ({ ...s, n: open.filter((c) => c.stage_id === s.id).length })).filter((s) => !s.is_closed)
    const outcomes = stages.filter((s) => s.is_closed).map((s) => ({ ...s, n: closedInRange.filter((c) => c.stage_id === s.id).length }))

    const pmap = Object.fromEntries(data.priests.map((p) => [p.id, p]))
    const load = data.priests.map((p) => ({
      ...p,
      primary: open.filter((c) => c.case_priests?.some((x) => x.priest_id === p.id && x.is_primary)).length,
      shared: open.filter((c) => c.case_priests?.some((x) => x.priest_id === p.id && !x.is_primary)).length,
      closed: closedInRange.filter((c) => c.case_priests?.some((x) => x.priest_id === p.id)).length,
    })).filter((p) => p.primary + p.shared + p.closed > 0).sort((a, b) => b.primary - a.primary)

    return {
      all, inRange, open, closedInRange, reconciled, avgDays, months, maxM, byType, byStage, outcomes, load, pmap,
      newCount: since ? all.filter((c) => new Date(c.created_at) >= since).length : all.length,
      urgent: open.filter((c) => c.priority !== 'normal').length,
      rate: closedInRange.length ? Math.round((reconciled.length / closedInRange.length) * 100) : null,
    }
  }, [data, range, stages, ptypes, stageById])

  const exportAll = () => {
    const rows = r.all.map((c) => {
      const pr = c.case_priests?.find((x) => x.is_primary)
      return [
        c.case_no, caseLabel(c), c.title || '', stageById(c.stage_id)?.name || '', PRIORITY[c.priority]?.label || '',
        (c.problem_type_ids || []).map((t) => ptypeById(t)?.name).filter(Boolean).join(' / '),
        pr ? priestName(r.pmap[pr.priest_id]) : '', c.next_step || '', c.next_step_date || '',
        fmtDate(c.created_at), c.closed_at ? fmtDate(c.closed_at) : '',
      ]
    })
    downloadCSV(`majlis-report-${new Date().toISOString().slice(0, 10)}`,
      ['رقم الملف', 'الأسرة', 'اسم الملف', 'المرحلة', 'الأهمية', 'موضوع الخلاف', 'الأب المسؤول', 'الخطوة الجاية', 'ميعادها', 'تاريخ الفتح', 'تاريخ القفل'], rows)
  }

  const Bar = ({ n, max, color }) => <span className="sb-track"><i style={{ width: `${n ? Math.max(4, (n / max) * 100) : 0}%`, background: color }} /></span>

  return (
    <div className="page reports">
      <PageHead title="التقارير" sub={council.name}
        actions={r && <>
          <button className="btn btn-ghost no-print" onClick={() => window.print()}><Icon name="print" size={18} /> <span className="hide-sm">طباعة</span></button>
          <button className="btn btn-primary no-print" onClick={exportAll}><Icon name="excel" size={18} /> <span className="hide-sm">تصدير Excel</span></button>
        </>} />

      <div className="print-only rep-print-h">
        <b>{settings?.app_name} {settings?.app_subtitle}</b> — تقرير {council.name} — {fmtDate(new Date())} — {priestName(me)}
      </div>

      <div className="seg no-print">
        {RANGES.map(([v, l]) => <button key={v} className={range === v ? 'on' : ''} onClick={() => setRange(v)}>{l}</button>)}
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <SkelPage /> : r && (
        <>
          <div className="stats">
            <div className="stat"><span className="stat-ic"><Icon name="folder" /></span><b>{r.open.length}</b><span>ملف مفتوح حالياً</span></div>
            <div className="stat s-blue"><span className="stat-ic"><Icon name="plus" /></span><b>{r.newCount}</b><span>ملف جديد في الفترة</span></div>
            <div className="stat s-green"><span className="stat-ic"><Icon name="heart" /></span><b>{r.rate === null ? '—' : r.rate + '%'}</b><span>نسبة الصلح من المقفولة</span></div>
            <div className="stat s-amber"><span className="stat-ic"><Icon name="clock" /></span><b>{r.avgDays === null ? '—' : r.avgDays}</b><span>متوسط أيام حل الملف</span></div>
          </div>

          <section className="card">
            <div className="card-h"><h2><Icon name="chart" size={18} /> الحركة الشهرية</h2>
              <span className="legend"><i className="lg-open" /> اتفتحت <i className="lg-closed" /> اتقفلت</span></div>
            <div className="months">
              {r.months.map((m, i) => (
                <div key={i} className="mcol" title={`${m.label}: ${m.opened} اتفتحت، ${m.closed} اتقفلت`}>
                  <div className="mbars">
                    <i className="b-open" style={{ height: `${(m.opened / r.maxM) * 100}%` }}>{m.opened || ''}</i>
                    <i className="b-closed" style={{ height: `${(m.closed / r.maxM) * 100}%` }}>{m.closed || ''}</i>
                  </div>
                  <small>{m.label}</small>
                </div>
              ))}
            </div>
          </section>

          <div className="grid2">
            <section className="card">
              <div className="card-h"><h2>الملفات المفتوحة حسب المرحلة</h2></div>
              <div className="stage-bars">
                {r.byStage.map((s) => (
                  <div key={s.id} className="stage-bar static" style={{ '--c': s.color }}>
                    <span className="sb-name">{s.name}</span><Bar n={s.n} max={Math.max(1, r.open.length)} /><b>{s.n}</b>
                  </div>
                ))}
              </div>
            </section>
            <section className="card">
              <div className="card-h"><h2>نتايج الملفات المقفولة</h2><span className="chip">{r.closedInRange.length} ملف</span></div>
              {r.closedInRange.length === 0 ? <p className="muted">مفيش ملفات اتقفلت في الفترة دي.</p> : (
                <div className="stage-bars">
                  {r.outcomes.map((s) => (
                    <div key={s.id} className="stage-bar static" style={{ '--c': s.color }}>
                      <span className="sb-name">{s.name}</span><Bar n={s.n} max={r.closedInRange.length} /><b>{s.n}</b>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="card">
            <div className="card-h"><h2>أكتر موضوعات الخلاف</h2></div>
            {r.byType.length === 0 ? <p className="muted">مفيش بيانات.</p> : (
              <div className="stage-bars">
                {r.byType.map((t) => (
                  <div key={t.id} className="stage-bar static wide-name">
                    <span className="sb-name">{t.name}</span><Bar n={t.n} max={r.byType[0].n} color="var(--gold)" /><b>{t.n}</b>
                  </div>
                ))}
              </div>
            )}
          </section>

          {r.load.length > 0 && (
            <section className="card">
              <div className="card-h"><h2><Icon name="users" size={18} /> توزيع الملفات على الآباء</h2></div>
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>الأب</th><th>مسؤول أساسي (مفتوح)</th><th>مشارك (مفتوح)</th><th>اتقفلت في الفترة</th></tr></thead>
                  <tbody>
                    {r.load.map((p) => (
                      <tr key={p.id}><td style={{ textAlign: 'right' }}>{priestName(p)}</td><td><b>{p.primary}</b></td><td>{p.shared}</td><td>{p.closed}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!me.is_super_admin && council.my_role !== 'head' && <p className="muted small mt">الأرقام دي محسوبة من الملفات اللي إنت مشارك فيها بس.</p>}
            </section>
          )}

          <div className="stats">
            <div className="stat s-red"><span className="stat-ic"><Icon name="alert" /></span><b>{r.urgent}</b><span>ملف عاجل مفتوح</span></div>
            <div className="stat"><span className="stat-ic"><Icon name="layers" /></span><b>{r.all.length}</b><span>إجمالي الملفات</span></div>
          </div>
        </>
      )}
    </div>
  )
}
