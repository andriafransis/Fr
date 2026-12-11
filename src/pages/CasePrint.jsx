import { useEffect } from 'react'
import Icon from '../components/Icon'
import { Spinner, ErrorBox, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { back } from '../lib/router'
import { PRIORITY, SESSION_TYPES, SESSION_STATUS, fmtDate, fmtDateTime, ageFrom, priestName, caseLabelFull } from '../lib/format'

export default function CasePrint({ id }) {
  const { council, stageById, ptypeById, settings, me } = useApp()
  const { data, loading, error } = useAsync(async () => {
    const [c, sessions, priests] = await Promise.all([api.getCase(id), api.listSessions(id), api.councilPriests(council.id)])
    return { c, sessions: [...sessions].sort((a, b) => a.session_date.localeCompare(b.session_date)), priests }
  }, [id])

  useEffect(() => { document.body.classList.add('printing-page'); return () => document.body.classList.remove('printing-page') }, [])

  if (loading) return <Spinner />
  if (error || !data?.c) return <ErrorBox error={error || 'الملف مش متاح'} />
  const { c, sessions, priests } = data
  const pmap = Object.fromEntries(priests.map((p) => [p.id, p]))
  const H = c.case_parties.find((p) => p.side === 'husband') || {}
  const W = c.case_parties.find((p) => p.side === 'wife') || {}
  const doPrint = () => { api.logAccess(id, 'print'); window.print() }
  const partyRows = [
    ['الاسم', 'full_name'], ['الرقم القومي', 'national_id'], ['السن', (p) => p.birth_date ? `${ageFrom(p.birth_date)} سنة` : ''],
    ['الموبايل', (p) => [p.phone, p.phone2].filter(Boolean).join(' / ')], ['العنوان', 'address'], ['الشغل', 'job'],
    ['المؤهل', 'education'], ['الكنيسة', 'church'], ['أب الاعتراف', (p) => [p.confession_father, p.confession_father_phone].filter(Boolean).join(' — ')],
    ['أقرب قريب', (p) => [p.family_contact, p.family_contact_phone].filter(Boolean).join(' — ')],
  ]
  const val = (p, k) => (typeof k === 'function' ? k(p) : p[k]) || '—'

  return (
    <div className="print-wrap">
      <div className="print-tools no-print">
        <button className="btn btn-ghost" onClick={() => back('/case/' + id)}><Icon name="back" /> رجوع</button>
        <span className="muted small grow">المعاينة على مقاس A4</span>
        <button className="btn btn-primary" onClick={doPrint}><Icon name="print" /> طباعة / حفظ PDF</button>
      </div>
      <article className="a4">
        <header className="a4-h">
          <div>
            <h1>{settings?.app_name} <small>{settings?.app_subtitle}</small></h1>
            <div>{council.name}</div>
          </div>
          <div className="a4-no">
            <b>ملف رقم {c.case_no}</b>
            <span>سرّي</span>
          </div>
        </header>

        <table className="a4-t">
          <tbody>
            <tr><th>الملف</th><td colSpan={3}>{caseLabelFull(c)}{c.title && c.title !== caseLabelFull(c) ? ` — ${c.title}` : ''}</td></tr>
            <tr><th>المرحلة</th><td>{stageById(c.stage_id)?.name}</td><th>الأهمية</th><td>{PRIORITY[c.priority]?.label}</td></tr>
            <tr><th>تاريخ الفتح</th><td>{fmtDate(c.created_at)}</td><th>الآباء</th><td>{c.case_priests.map((p) => priestName(pmap[p.priest_id]) + (p.is_primary ? ' (أساسي)' : '')).join('، ')}</td></tr>
            <tr><th>موضوع الخلاف</th><td colSpan={3}>{(c.problem_type_ids || []).map((t) => ptypeById(t)?.name).join('، ') || '—'}</td></tr>
          </tbody>
        </table>

        <h2>الزوجين</h2>
        <table className="a4-t">
          <thead><tr><th style={{ width: '22%' }}>البيان</th><th>الزوج</th><th>الزوجة</th></tr></thead>
          <tbody>
            {partyRows.map(([l, k]) => <tr key={l}><th>{l}</th><td>{val(H, k)}</td><td>{val(W, k)}</td></tr>)}
          </tbody>
        </table>

        <h2>الزواج والأولاد</h2>
        <table className="a4-t">
          <tbody>
            <tr><th>تاريخ الزواج</th><td>{fmtDate(c.marriage_date)}</td><th>كنيسة الإكليل</th><td>{c.marriage_church || '—'}</td></tr>
            <tr><th>منفصلين؟</th><td>{c.separated ? `أيوه${c.separation_date ? ' من ' + fmtDate(c.separation_date) : ''}` : 'لا'}</td><th>الوضع الحالي</th><td>{c.living_situation || '—'}</td></tr>
            <tr><th>الأولاد</th><td colSpan={3}>{c.case_children.length ? c.case_children.map((k) => `${k.full_name}${k.birth_date ? ` (${ageFrom(k.birth_date)} سنة)` : ''}${k.lives_with ? ` — ${k.lives_with}` : ''}`).join('، ') : 'لا يوجد'}</td></tr>
          </tbody>
        </table>

        <h2>وصف المشكلة</h2>
        <div className="a4-box pre">{c.summary || '—'}</div>
        {(c.husband_demands || c.wife_demands) && (
          <table className="a4-t">
            <thead><tr><th>وجهة نظر الزوج</th><th>وجهة نظر الزوجة</th></tr></thead>
            <tbody><tr><td className="pre">{c.husband_demands || '—'}</td><td className="pre">{c.wife_demands || '—'}</td></tr></tbody>
          </table>
        )}

        <h2>الجلسات ({sessions.length})</h2>
        {sessions.length === 0 ? <p>لا يوجد.</p> : (
          <table className="a4-t sessions">
            <thead><tr><th style={{ width: '16%' }}>التاريخ</th><th style={{ width: '14%' }}>النوع</th><th>ما دار في الجلسة</th><th style={{ width: '24%' }}>القرار / التعهدات</th></tr></thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>{fmtDateTime(s.session_date)}<br /><small>{SESSION_STATUS[s.status]}</small></td>
                  <td>{SESSION_TYPES[s.session_type]}{s.attendees ? <><br /><small>{s.attendees}</small></> : null}</td>
                  <td className="pre">{s.summary || '—'}</td>
                  <td className="pre">{[s.decisions, s.commitments].filter(Boolean).join('\n') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h2>المتابعة</h2>
        <table className="a4-t">
          <tbody>
            <tr><th>الخطوة الجاية</th><td>{c.next_step || '—'}</td><th>ميعادها</th><td>{fmtDate(c.next_step_date)}</td></tr>
            {c.outcome && <tr><th>النتيجة النهائية</th><td colSpan={3} className="pre">{c.outcome}</td></tr>}
          </tbody>
        </table>

        <footer className="a4-f">
          <span>طُبع بواسطة {priestName(me)} — {fmtDateTime(new Date())}</span>
          <span>مستند سرّي خاص بالمجلس — غير مسموح بتداوله</span>
        </footer>
      </article>
    </div>
  )
}
