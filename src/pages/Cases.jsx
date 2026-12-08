import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import CaseCard from '../components/CaseCard'
import { SkelCards, ErrorBox, Empty, PageHead, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { normalize, isOverdue, caseLabel, PRIORITY, fmtDate } from '../lib/format'
import { downloadCSV } from '../lib/export'

export default function Cases({ query = {} }) {
  const { council, stages, ptypes, stageById, ptypeById, me } = useApp()
  const { data, loading, error, reload } = useAsync(() => api.listCases(council.id), [council.id])
  const [q, setQ] = useState('')
  const [stage, setStage] = useState(query.stage ? Number(query.stage) : 'open')
  const [prio, setPrio] = useState(query.prio || '')
  const [ptype, setPtype] = useState('')
  const [late, setLate] = useState(!!query.late)
  const [mineOnly, setMineOnly] = useState(false)
  const [sort, setSort] = useState('updated')

  const list = useMemo(() => {
    if (!data) return []
    const nq = normalize(q)
    let r = data.filter((c) => {
      const st = stageById(c.stage_id)
      if (stage === 'open' && st?.is_closed) return false
      if (stage === 'closed' && !st?.is_closed) return false
      if (typeof stage === 'number' && c.stage_id !== stage) return false
      if (prio === 'urgent' && c.priority === 'normal') return false
      if (ptype && !c.problem_type_ids?.includes(Number(ptype))) return false
      if (late && !(isOverdue(c.next_step_date) && !st?.is_closed)) return false
      if (mineOnly && !c.case_priests?.some((p) => p.priest_id === me.id && p.is_primary)) return false
      if (nq) {
        const hay = normalize([c.case_no, c.title, ...(c.case_parties || []).flatMap((p) => [p.full_name, p.phone])].join(' '))
        if (!nq.split(/\s+/).every((w) => hay.includes(w))) return false
      }
      return true
    })
    if (sort === 'no') r = [...r].sort((a, b) => b.case_no - a.case_no)
    if (sort === 'next') r = [...r].sort((a, b) => (a.next_step_date || '9999').localeCompare(b.next_step_date || '9999'))
    if (sort === 'prio') {
      const w = { very_urgent: 0, urgent: 1, normal: 2 }
      r = [...r].sort((a, b) => w[a.priority] - w[b.priority])
    }
    return r
  }, [data, q, stage, prio, ptype, late, mineOnly, sort, stageById, me.id])

  const counts = useMemo(() => {
    const m = { open: 0, closed: 0, all: data?.length || 0 }
    data?.forEach((c) => {
      const st = stageById(c.stage_id)
      if (st?.is_closed) m.closed++; else m.open++
      m[c.stage_id] = (m[c.stage_id] || 0) + 1
    })
    return m
  }, [data, stageById])

  const filtersOn = prio || ptype || late || mineOnly
  const clear = () => { setPrio(''); setPtype(''); setLate(false); setMineOnly(false) }

  return (
    <div className="page">
      <PageHead title="الحالات" sub={council.name}
        actions={<>
          <button className="btn btn-ghost" disabled={!list.length} title="تصدير القائمة دي Excel" onClick={() => downloadCSV(`majlis-cases-${new Date().toISOString().slice(0, 10)}`,
            ['رقم الملف', 'الأسرة', 'تليفون الزوج', 'تليفون الزوجة', 'المرحلة', 'الأهمية', 'موضوع الخلاف', 'الخطوة الجاية', 'ميعادها', 'تاريخ الفتح'],
            list.map((c) => [c.case_no, caseLabel(c), c.case_parties?.find((x) => x.side === 'husband')?.phone || '', c.case_parties?.find((x) => x.side === 'wife')?.phone || '',
              stageById(c.stage_id)?.name || '', PRIORITY[c.priority]?.label, (c.problem_type_ids || []).map((t) => ptypeById(t)?.name).join(' / '),
              c.next_step || '', c.next_step_date || '', fmtDate(c.created_at)]))}>
            <Icon name="excel" size={18} /> <span className="hide-sm">Excel</span>
          </button>
          <button className="btn btn-primary" onClick={() => go('/cases/new')}><Icon name="plus" /> <span className="hide-sm">حالة جديدة</span></button>
        </>} />

      <div className="searchbar">
        <Icon name="search" />
        <input placeholder="ابحث باسم الزوج أو الزوجة أو التليفون أو رقم الملف" value={q} onChange={(e) => setQ(e.target.value)} />
        {q && <button className="icon-btn" onClick={() => setQ('')}><Icon name="x" size={16} /></button>}
      </div>

      <div className="chips-scroll">
        <button className={'fchip' + (stage === 'open' ? ' on' : '')} onClick={() => setStage('open')}>المفتوحة <em>{counts.open}</em></button>
        {stages.filter((s) => s.is_active).map((s) => (
          <button key={s.id} className={'fchip' + (stage === s.id ? ' on' : '')} style={{ '--c': s.color }} onClick={() => setStage(s.id)}>
            <i className="dot" />{s.name} <em>{counts[s.id] || 0}</em>
          </button>
        ))}
        <button className={'fchip' + (stage === 'closed' ? ' on' : '')} onClick={() => setStage('closed')}>المقفولة <em>{counts.closed}</em></button>
        <button className={'fchip' + (stage === 'all' ? ' on' : '')} onClick={() => setStage('all')}>الكل <em>{counts.all}</em></button>
      </div>

      <div className="filters">
        <select value={ptype} onChange={(e) => setPtype(e.target.value)}>
          <option value="">كل أنواع المشاكل</option>
          {ptypes.filter((p) => p.is_active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated">الأحدث تحديثاً</option>
          <option value="next">الخطوة الجاية الأقرب</option>
          <option value="prio">الأكثر عجلة</option>
          <option value="no">رقم الملف</option>
        </select>
        <label className="toggle"><input type="checkbox" checked={prio === 'urgent'} onChange={(e) => setPrio(e.target.checked ? 'urgent' : '')} /> العاجلة</label>
        <label className="toggle"><input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} /> المتأخرة</label>
        <label className="toggle"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> أنا المسؤول الأساسي</label>
        {filtersOn && <button className="link small" onClick={clear}>مسح الفلاتر</button>}
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <SkelCards n={6} /> : list.length === 0 ? (
        data?.length ? <Empty icon="search" title="مفيش نتايج" text="جرّب تغيّر البحث أو الفلاتر." />
          : <Empty icon="folder" title="لسه مفيش حالات" text="الحالات اللي تضيفها أو تتشارك فيها هتظهر هنا."
              action={<button className="btn btn-primary" onClick={() => go('/cases/new')}><Icon name="plus" /> إضافة حالة</button>} />
      ) : (
        <>
          <div className="muted small mb">{list.length} ملف</div>
          <div className="cards-grid">{list.map((c) => <CaseCard key={c.id} c={c} />)}</div>
        </>
      )}
    </div>
  )
}
