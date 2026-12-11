// مطبوعات المجلس الرسمية: محضر جلسة، إقرار وتعهد، جدول أعمال جلسة المجلس
import { useEffect, useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { Spinner, ErrorBox, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { back } from '../lib/router'
import {
  SESSION_TYPES, PRIORITY, fmtDate, fmtDateTime, fmtDay, fmtShortDate, priestName, caseLabelFull, isOverdue,
} from '../lib/format'

function useLoggedPrint(caseId) {
  useEffect(() => { document.body.classList.add('printing-page'); return () => document.body.classList.remove('printing-page') }, [])
  return () => { if (caseId) api.logAccess(caseId, 'print'); window.print() }
}

function PrintTools({ backTo, onPrint, children }) {
  return (
    <div className="print-tools no-print">
      <button className="btn btn-ghost" onClick={() => back(backTo)}><Icon name="back" /> رجوع</button>
      <span className="grow">{children}</span>
      <button className="btn btn-primary" onClick={onPrint}><Icon name="print" /> طباعة / حفظ PDF</button>
    </div>
  )
}

function DocHead({ title, no, council }) {
  const { settings } = useApp()
  return (
    <header className="a4-h">
      <div className="a4-brand">
        <span className="a4-cross" aria-hidden="true">☩</span>
        <div>
          <h1>{settings?.app_name} <small>{settings?.app_subtitle}</small></h1>
          <div>{council.name}</div>
        </div>
      </div>
      <div className="a4-no">
        <b>{title}</b>
        {no && <span className="a4-ref">{no}</span>}
        <span className="a4-secret">سرّي</span>
      </div>
    </header>
  )
}

function Signatures({ items }) {
  return (
    <div className="sigs">
      {items.map((t) => (
        <div key={t} className="sig"><span className="sig-line" /><small>{t}</small></div>
      ))}
    </div>
  )
}

const partyName = (c, side) => c.case_parties.find((p) => p.side === side)?.full_name || (side === 'husband' ? 'الزوج' : 'الزوجة')

// ---------------------------------------------------------------- محضر جلسة
export function SessionMinutes({ caseId, sessionId }) {
  const { council, me } = useApp()
  const { data, loading, error } = useAsync(async () => {
    const [c, sessions, priests] = await Promise.all([api.getCase(caseId), api.listSessions(caseId), api.councilPriests(council.id)])
    return { c, s: sessions.find((x) => x.id === sessionId), priests }
  }, [caseId, sessionId])
  const doPrint = useLoggedPrint(caseId)
  if (loading) return <Spinner />
  if (error || !data?.c || !data?.s) return <ErrorBox error={error || 'الجلسة مش متاحة'} />
  const { c, s, priests } = data
  const pmap = Object.fromEntries(priests.map((p) => [p.id, p]))
  const casePriests = c.case_priests.map((x) => pmap[x.priest_id]).filter(Boolean)
  return (
    <div className="print-wrap">
      <PrintTools backTo={`/case/${caseId}?tab=sessions`} onPrint={doPrint}><span className="muted small">محضر جلسة — مقاس A4</span></PrintTools>
      <article className="a4">
        <DocHead title="محضر جلسة" no={`ملف رقم ${c.case_no}`} council={council} />
        <table className="a4-t">
          <tbody>
            <tr><th>الأسرة</th><td colSpan={3}>{caseLabelFull(c)}</td></tr>
            <tr><th>التاريخ والوقت</th><td>{fmtDay(s.session_date)} — {fmtDateTime(s.session_date).split('—')[1]}</td><th>نوع الجلسة</th><td>{SESSION_TYPES[s.session_type]}</td></tr>
            <tr><th>المكان</th><td>{s.place || '—'}</td><th>الحضور</th><td>{s.attendees || '—'}</td></tr>
            <tr><th>الآباء</th><td colSpan={3}>{casePriests.map(priestName).join('، ')}</td></tr>
          </tbody>
        </table>
        <h2>ما دار في الجلسة</h2>
        <div className="a4-box pre tall">{s.summary || ''}</div>
        <h2>القرارات</h2>
        <div className="a4-box pre">{s.decisions || ''}</div>
        <h2>التعهدات والمطلوب من كل طرف</h2>
        <div className="a4-box pre">{s.commitments || ''}</div>
        <h2>الخطوة الجاية</h2>
        <div className="a4-box">{c.next_step ? `${c.next_step}${c.next_step_date ? ` — ${fmtDate(c.next_step_date)}` : ''}` : ''}</div>
        <Signatures items={[...casePriests.map(priestName), partyName(c, 'husband'), partyName(c, 'wife')]} />
        <footer className="a4-f">
          <span>حُرر بواسطة {priestName(me)} — {fmtDateTime(new Date())}</span>
          <span>مستند سرّي خاص بالمجلس — غير مسموح بتداوله</span>
        </footer>
      </article>
    </div>
  )
}

// ---------------------------------------------------------------- إقرار وتعهد
export function Pledge({ caseId }) {
  const { council } = useApp()
  const { data, loading, error } = useAsync(async () => {
    const [c, sessions, priests] = await Promise.all([api.getCase(caseId), api.listSessions(caseId), api.councilPriests(council.id)])
    return { c, sessions, priests }
  }, [caseId])
  const doPrint = useLoggedPrint(caseId)
  const [items, setItems] = useState(null)
  const [extra, setExtra] = useState('')

  useEffect(() => {
    if (!data || items) return
    const last = data.sessions.find((s) => s.status === 'done' && s.commitments)
    const base = last?.commitments ? last.commitments.split(/\n|،|\./).map((x) => x.trim()).filter((x) => x.length > 2) : []
    setItems([...base,
      'الالتزام بالاحترام المتبادل وعدم الإهانة بالكلام أو الفعل.',
      'عدم إشراك الأهل في الخلافات الخاصة بالبيت.',
      'الرجوع لأب الاعتراف عند أي خلاف قبل تصعيده.',
      'الالتزام بحضور جلسات المتابعة في مواعيدها.',
    ])
  }, [data, items])

  if (loading || !items) return <Spinner />
  if (error || !data?.c) return <ErrorBox error={error || 'الملف مش متاح'} />
  const { c, priests } = data
  const pmap = Object.fromEntries(priests.map((p) => [p.id, p]))
  const casePriests = c.case_priests.map((x) => pmap[x.priest_id]).filter(Boolean)
  const H = partyName(c, 'husband'), W = partyName(c, 'wife')
  return (
    <div className="print-wrap">
      <PrintTools backTo={`/case/${caseId}`} onPrint={doPrint}><span className="muted small">عدّل البنود هنا قبل الطباعة</span></PrintTools>
      <div className="pledge-edit no-print card">
        <h3>بنود التعهد <small className="muted">(أول بنود متاخدة من تعهدات آخر جلسة)</small></h3>
        {items.map((t, i) => (
          <div key={i} className="row-gap mb">
            <input value={t} onChange={(e) => setItems((a) => a.map((x, j) => j === i ? e.target.value : x))} />
            <button className="icon-btn danger" onClick={() => setItems((a) => a.filter((_, j) => j !== i))}><Icon name="trash" size={16} /></button>
          </div>
        ))}
        <div className="row-gap">
          <input value={extra} placeholder="بند جديد…" onChange={(e) => setExtra(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && extra.trim()) { setItems((a) => [...a, extra.trim()]); setExtra('') } }} />
          <button className="btn btn-ghost" onClick={() => { if (extra.trim()) { setItems((a) => [...a, extra.trim()]); setExtra('') } }}><Icon name="plus" size={16} /> إضافة</button>
        </div>
      </div>
      <article className="a4">
        <DocHead title="إقرار وتعهد" no={`ملف رقم ${c.case_no}`} council={council} />
        <p className="pledge-intro">
          إنه في يوم {fmtDay(new Date())}، وبحضور {casePriests.map(priestName).join(' و ') || 'آباء المجلس'}،
          نقر نحن الموقعين أدناه: <b>{H}</b> و<b>{W}</b>، بأننا نتعهد أمام الله والكنيسة بالآتي:
        </p>
        <ol className="pledge-list">{items.filter((x) => x.trim()).map((t, i) => <li key={i}>{t}</li>)}</ol>
        <p className="pledge-intro">
          ونقر بأن هذا التعهد صدر منا بكامل إرادتنا، حرصاً على سلام بيتنا وأولادنا، وأن المجلس من حقه متابعة تنفيذه.
        </p>
        <p className="pledge-verse">«ما جمعه الله لا يفرقه إنسان» (مت 19: 6)</p>
        <Signatures items={[`الزوج: ${H}`, `الزوجة: ${W}`, ...casePriests.map(priestName)]} />
        <footer className="a4-f"><span>تاريخ التحرير: {fmtDate(new Date())}</span><span>مستند سرّي خاص بالمجلس</span></footer>
      </article>
    </div>
  )
}

// ---------------------------------------------------------------- جدول أعمال جلسة المجلس
export function CouncilAgenda() {
  const { council, me, stageById, ptypeById } = useApp()
  const [date, setDate] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const [sel, setSel] = useState(null)
  const { data, loading, error } = useAsync(async () => {
    const [cases, priests] = await Promise.all([api.listCases(council.id), api.councilPriests(council.id)])
    return { cases, priests }
  }, [council.id])
  const doPrint = useLoggedPrint(null)

  const open = useMemo(() => {
    if (!data) return []
    const w = { very_urgent: 0, urgent: 1, normal: 2 }
    return data.cases.filter((c) => !stageById(c.stage_id)?.is_closed)
      .sort((a, b) => w[a.priority] - w[b.priority] || (a.next_step_date || '9').localeCompare(b.next_step_date || '9'))
  }, [data, stageById])
  useEffect(() => { if (open.length && !sel) setSel(new Set(open.map((c) => c.id))) }, [open, sel])

  if (loading || !sel) return data && !open.length ? <ErrorBox error="مفيش ملفات مفتوحة" /> : <Spinner />
  if (error) return <ErrorBox error={error} />
  const pmap = Object.fromEntries(data.priests.map((p) => [p.id, p]))
  const rows = open.filter((c) => sel.has(c.id))
  return (
    <div className="print-wrap">
      <PrintTools backTo="/agenda" onPrint={doPrint}>
        <label className="toggle">تاريخ الجلسة <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 'auto', minHeight: 36 }} /></label>
      </PrintTools>
      <div className="pledge-edit no-print card">
        <h3>الملفات اللي هتتعرض ({rows.length} من {open.length})</h3>
        <div className="pick-chips">
          {open.map((c) => (
            <button key={c.id} className={'pchip' + (sel.has(c.id) ? ' on' : '')}
              onClick={() => setSel((s) => { const n = new Set(s); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n })}>
              #{c.case_no} {caseLabelFull(c).split(' و ')[0]}
            </button>
          ))}
        </div>
      </div>
      <article className="a4">
        <DocHead title="جدول أعمال جلسة المجلس" no={fmtDay(date)} council={council} />
        <table className="a4-t agenda-t">
          <thead><tr><th style={{ width: '6%' }}>م</th><th style={{ width: '8%' }}>الملف</th><th>الأسرة / الموضوع</th><th style={{ width: '13%' }}>المرحلة</th><th style={{ width: '15%' }}>الأب المسؤول</th><th style={{ width: '20%' }}>الخطوة الجاية</th><th style={{ width: '18%' }}>قرار المجلس</th></tr></thead>
          <tbody>
            {rows.map((c, i) => {
              const pr = c.case_priests?.find((x) => x.is_primary)
              return (
                <tr key={c.id}>
                  <td>{i + 1}</td>
                  <td>#{c.case_no}{c.priority !== 'normal' && <><br /><small className="red">{PRIORITY[c.priority].label}</small></>}</td>
                  <td><b>{caseLabelFull(c)}</b><br /><small>{(c.problem_type_ids || []).map((t) => ptypeById(t)?.name).join('، ')}</small></td>
                  <td>{stageById(c.stage_id)?.name}</td>
                  <td>{pr ? priestName(pmap[pr.priest_id]) : '—'}</td>
                  <td>{c.next_step || '—'}{c.next_step_date && <><br /><small className={isOverdue(c.next_step_date) ? 'red' : ''}>{fmtShortDate(c.next_step_date)}</small></>}</td>
                  <td />
                </tr>
              )
            })}
          </tbody>
        </table>
        <h2>ملاحظات الجلسة</h2>
        <div className="a4-box tall" />
        <Signatures items={['رئيس المجلس', 'أمين سر المجلس']} />
        <footer className="a4-f"><span>أعدّه {priestName(me)} — {fmtDateTime(new Date())}</span><span>مستند سرّي خاص بالمجلس</span></footer>
      </article>
    </div>
  )
}
