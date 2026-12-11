import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../components/Icon'
import SessionForm from '../components/SessionForm'
import { Spinner, Skeleton, ErrorBox, Tabs, StageChip, Modal, Field, Confirm, Row, Empty, useAsync } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go, back } from '../lib/router'
import {
  PRIORITY, SESSION_TYPES, SESSION_STATUS, caseLabel, fmtDate, fmtDateTime, fmtDay, fmtTime, fmtShortDate,
  relDays, isOverdue, ageFrom, yearsSince, fileSize, priestName, isPrivate,
} from '../lib/format'

export default function CaseView({ id, tab: tabQ }) {
  const { council, stageById, ptypeById, me, toast } = useApp()
  const [tab, setTabS] = useState(tabQ || 'summary')
  const setTab = (t) => { setTabS(t); window.history.replaceState(null, '', `#/case/${id}?tab=${t}`) }
  const main = useAsync(async () => {
    const [c, priests] = await Promise.all([api.getCase(id), api.councilPriests(council.id)])
    return { c, priests }
  }, [id])
  const sessions = useAsync(() => api.listSessions(id), [id])
  const logged = useRef(false)
  const [stageOpen, setStageOpen] = useState(false)
  const [nextOpen, setNextOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)

  useEffect(() => {
    if (main.data?.c && !logged.current) { logged.current = true; api.logAccess(id, 'view') }
  }, [main.data, id])

  if (main.loading && !main.data) {
    return (
      <div className="page">
        <Skeleton h={170} r={22} /><Skeleton h={64} r={16} /><Skeleton h={48} r={14} />
        <Skeleton h={90} r={16} /><Skeleton h={200} r={16} />
      </div>
    )
  }
  if (main.error) return <div className="page"><ErrorBox error={main.error} onRetry={main.reload} /></div>
  const c = main.data?.c
  if (!c) {
    return (
      <div className="page">
        <Empty icon="lock" title="الملف مش متاح" text="الملف ده مش موجود أو مش مضاف عليك."
          action={<button className="btn btn-primary" onClick={() => go('/cases', { replace: true })}>الحالات</button>} />
      </div>
    )
  }

  const stage = stageById(c.stage_id)
  const pr = PRIORITY[c.priority]
  const pmap = Object.fromEntries((main.data.priests || []).map((p) => [p.id, p]))
  const primary = c.case_priests.find((p) => p.is_primary)
  const isPrimary = primary?.priest_id === me.id
  const isHead = council.my_role === 'head' || me.is_super_admin
  const husband = c.case_parties.find((p) => p.side === 'husband') || {}
  const wife = c.case_parties.find((p) => p.side === 'wife') || {}
  const reload = () => { main.reload(); sessions.reload() }
  const planned = (sessions.data || []).filter((s) => s.status === 'planned').length

  const tabs = [
    { key: 'summary', label: 'الملخص', icon: 'file' },
    { key: 'sessions', label: 'الجلسات', icon: 'calendar', count: sessions.data?.length },
    { key: 'family', label: 'الأسرة', icon: 'users' },
    { key: 'priests', label: 'الآباء', icon: 'cross', count: c.case_priests.length },
    { key: 'files', label: 'المرفقات', icon: 'clip' },
    { key: 'notes', label: 'ملاحظات', icon: 'note' },
    { key: 'log', label: 'السجل', icon: 'activity' },
  ]

  return (
    <div className="page">
      <div className="case-head" style={{ '--sc': stage?.color || '#7a2335' }}>
        <div className="ch-top">
          <button className="icon-btn on-dark" onClick={() => back('/cases')} aria-label="رجوع"><Icon name="back" /></button>
          <span className="ch-no">ملف رقم {c.case_no}</span>
          <span className="grow" />
          <button className="icon-btn on-dark" title="طباعة" onClick={() => go(`/case/${id}/print`)}><Icon name="print" /></button>
          <button className="icon-btn on-dark" title="تعديل" onClick={() => go(`/case/${id}/edit`)}><Icon name="edit" /></button>
          {(isPrimary || isHead) && <button className="icon-btn on-dark" title="حذف" onClick={() => setDelOpen(true)}><Icon name="trash" /></button>}
        </div>
        <h1 className="ch-name">{caseLabel(c)}</h1>
        {c.title && c.title !== caseLabel(c) && !isPrivate() && <div className="ch-title">{c.title}</div>}
        <div className="ch-chips">
          <button className="stage-btn" onClick={() => setStageOpen(true)}>
            <StageChip stage={stage} /> <Icon name="down" size={14} />
          </button>
          {c.priority !== 'normal' && <span className={'prio ' + pr.cls}>{pr.label}</span>}
          {c.separated && <span className="chip chip-light">منفصلين {c.separation_date ? `من ${fmtShortDate(c.separation_date)}` : ''}</span>}
          {c.case_priests.length > 1 && <span className="chip chip-light"><Icon name="users" size={13} /> ملف مشترك</span>}
        </div>
      </div>

      <button className={'next-box' + (isOverdue(c.next_step_date) && !stage?.is_closed ? ' late' : '')} onClick={() => setNextOpen(true)}>
        <span className="nb-ic"><Icon name="step" /></span>
        <span className="grow">
          <small>الخطوة الجاية</small>
          <b>{c.next_step || 'مفيش خطوة متحددة — اضغط لتحديدها'}</b>
        </span>
        {c.next_step_date && <span className="nb-date"><b>{fmtShortDate(c.next_step_date)}</b><small>{relDays(c.next_step_date)}</small></span>}
        <Icon name="edit" size={16} />
      </button>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      <div className="tab-body">
        {tab === 'summary' && <SummaryTab c={c} ptypeById={ptypeById} pmap={pmap} primary={primary} sessions={sessions.data || []} planned={planned} onTab={setTab} />}
        {tab === 'sessions' && <SessionsTab caseId={id} sessions={sessions} />}
        {tab === 'family' && <FamilyTab c={c} husband={husband} wife={wife} />}
        {tab === 'priests' && <PriestsTab c={c} pmap={pmap} priests={main.data.priests} me={me} isPrimary={isPrimary} isHead={isHead} reload={main.reload} toast={toast} />}
        {tab === 'files' && <FilesTab caseId={id} me={me} isPrimary={isPrimary} toast={toast} />}
        {tab === 'notes' && <NotesTab caseId={id} me={me} pmap={pmap} toast={toast} />}
        {tab === 'log' && <LogTab caseId={id} pmap={pmap} stageById={stageById} />}
      </div>

      {stageOpen && <StageModal c={c} onClose={() => setStageOpen(false)} onDone={() => { setStageOpen(false); reload() }} />}
      {nextOpen && <NextModal c={c} onClose={() => setNextOpen(false)} onDone={() => { setNextOpen(false); main.reload() }} />}
      <Confirm open={delOpen} danger title="حذف الملف نهائياً؟" okText="حذف نهائي"
        text="هيتحذف الملف بكل الجلسات والملاحظات والمرفقات، ومش هيرجع تاني. لو الحالة خلصت الأفضل تغيّر مرحلتها لـ «مغلقة» بدل الحذف."
        onClose={() => setDelOpen(false)}
        onOk={async () => {
          try { await api.deleteCase(id); toast('اتحذف الملف'); go('/cases', { replace: true }) }
          catch (e) { toast(e.message, 'err'); setDelOpen(false) }
        }} />
    </div>
  )
}

// ------------------------------------------------------------------ الملخص
function SummaryTab({ c, ptypeById, pmap, primary, sessions, planned, onTab }) {
  const done = sessions.filter((s) => s.status === 'done')
  const last = done[0]
  const nextS = [...sessions].filter((s) => s.status === 'planned').sort((a, b) => a.session_date.localeCompare(b.session_date))[0]
  return (
    <div className="stack">
      <div className="mini-stats">
        <div><b>{done.length}</b><span>جلسة تمّت</span></div>
        <div><b>{planned}</b><span>جلسة جاية</span></div>
        <div><b>{c.marriage_date ? yearsSince(c.marriage_date) : '—'}</b><span>مدة الزواج</span></div>
        <div><b>{fmtShortDate(c.created_at)}</b><span>تاريخ فتح الملف</span></div>
      </div>

      {nextS && (
        <button className="info-line" onClick={() => onTab('sessions')}>
          <Icon name="calendar" /> <span className="grow">الجلسة الجاية: <b>{SESSION_TYPES[nextS.session_type]}</b> — {fmtDay(nextS.session_date)} {fmtTime(nextS.session_date)}</span>
          <Icon name="chev" size={16} />
        </button>
      )}

      <section className="card">
        <div className="card-h"><h2>موضوع الخلاف</h2></div>
        {c.problem_type_ids?.length > 0 && (
          <div className="cc-tags mb">{c.problem_type_ids.map((t) => <span key={t} className="tag">{ptypeById(t)?.name}</span>)}</div>
        )}
        <p className="pre">{c.summary || <span className="muted">مفيش وصف مكتوب.</span>}</p>
        {(c.husband_demands || c.wife_demands) && (
          <div className="two-col mt">
            <div className="side-box husband"><h4>وجهة نظر الزوج</h4><p className="pre">{c.husband_demands || '—'}</p></div>
            <div className="side-box wife"><h4>وجهة نظر الزوجة</h4><p className="pre">{c.wife_demands || '—'}</p></div>
          </div>
        )}
      </section>

      {last && (
        <section className="card">
          <div className="card-h"><h2>آخر جلسة</h2><button className="link" onClick={() => onTab('sessions')}>كل الجلسات</button></div>
          <div className="muted small mb">{SESSION_TYPES[last.session_type]} · {fmtDateTime(last.session_date)}</div>
          {last.summary && <p className="pre">{last.summary}</p>}
          {last.decisions && <div className="decision"><b>القرار:</b> {last.decisions}</div>}
        </section>
      )}

      <section className="card">
        <div className="card-h"><h2>بيانات الملف</h2></div>
        <div className="kv-grid">
          <Row label="الأب المسؤول" value={primary ? priestName(pmap[primary.priest_id]) : ''} />
          <Row label="وصلت عن طريق" value={c.source} />
          <Row label="محوّلة من" value={c.referred_by} />
          <Row label="تاريخ الزواج" value={c.marriage_date ? fmtDate(c.marriage_date) : ''} />
          <Row label="كنيسة الإكليل" value={c.marriage_church} />
          <Row label="الوضع الحالي" value={c.living_situation} />
          <Row label="آخر تحديث" value={fmtDateTime(c.updated_at)} />
          {c.closed_at && <Row label="اتقفل في" value={fmtDate(c.closed_at)} />}
        </div>
        {c.previous_attempts && <><h4 className="mt">محاولات صلح سابقة</h4><p className="pre">{c.previous_attempts}</p></>}
        {c.outcome && <div className="decision mt"><b>النتيجة النهائية:</b> {c.outcome}</div>}
      </section>
    </div>
  )
}

// ------------------------------------------------------------------ الجلسات
function SessionsTab({ caseId, sessions }) {
  const [edit, setEdit] = useState(null) // null | 'new' | session
  const [del, setDel] = useState(null)
  const { toast } = useApp()
  const list = sessions.data || []
  const planned = list.filter((s) => s.status === 'planned').sort((a, b) => a.session_date.localeCompare(b.session_date))
  const rest = list.filter((s) => s.status !== 'planned')
  return (
    <div className="stack">
      <div className="two-btn">
        <button className="btn btn-primary" onClick={() => setEdit('new')}><Icon name="plus" /> جلسة / مقابلة جديدة</button>
        <button className="btn btn-ghost" onClick={() => go(`/case/${caseId}/pledge/print`)}><Icon name="note" size={18} /> إقرار وتعهد للطباعة</button>
      </div>
      {sessions.loading && !sessions.data ? <Spinner /> : list.length === 0 ? (
        <Empty icon="calendar" title="لسه مفيش جلسات" text="سجّل كل جلسة استماع أو صلح هنا، بتاريخها واللي اتقال فيها والقرار." />
      ) : (
        <>
          {planned.length > 0 && <h3 className="sec-t">جلسات جاية</h3>}
          {planned.map((s) => <SessionCard key={s.id} s={s} onEdit={() => setEdit(s)} onDel={() => setDel(s)} />)}
          {rest.length > 0 && <h3 className="sec-t">اللي فات</h3>}
          <div className="timeline">
            {rest.map((s) => <SessionCard key={s.id} s={s} onEdit={() => setEdit(s)} onDel={() => setDel(s)} />)}
          </div>
        </>
      )}
      {edit && <SessionForm open caseId={caseId} session={edit === 'new' ? null : edit} onClose={() => setEdit(null)}
        onSaved={() => { setEdit(null); sessions.reload() }} />}
      <Confirm open={!!del} danger title="حذف الجلسة؟" okText="حذف" text="هتتحذف الجلسة دي من الملف."
        onClose={() => setDel(null)}
        onOk={async () => { try { await api.deleteSession(del.id); toast('اتحذفت'); setDel(null); sessions.reload() } catch (e) { toast(e.message, 'err') } }} />
    </div>
  )
}

function SessionCard({ s, onEdit, onDel }) {
  return (
    <div className={'session ' + s.status}>
      <div className="session-h">
        <span className="date-badge">
          <b>{new Date(s.session_date).getDate()}</b>
          <small>{new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(new Date(s.session_date))}</small>
        </span>
        <div className="grow">
          <b>{SESSION_TYPES[s.session_type]}</b>
          <div className="muted small">{fmtDay(s.session_date)} · {fmtTime(s.session_date)}{s.place ? ` · ${s.place}` : ''}</div>
        </div>
        <span className={'chip st-' + s.status}>{SESSION_STATUS[s.status]}</span>
        {s.status === 'done' && <button className="icon-btn" title="محضر الجلسة للطباعة" onClick={() => go(`/case/${s.case_id}/session/${s.id}/print`)}><Icon name="print" size={18} /></button>}
        <button className="icon-btn" onClick={onEdit} aria-label="تعديل"><Icon name="edit" size={18} /></button>
        <button className="icon-btn danger" onClick={onDel} aria-label="حذف"><Icon name="trash" size={18} /></button>
      </div>
      {s.attendees && <div className="small"><b>الحضور:</b> {s.attendees}</div>}
      {s.summary && <p className="pre">{s.summary}</p>}
      {s.decisions && <div className="decision"><b>القرارات:</b> {s.decisions}</div>}
      {s.commitments && <div className="commit"><b>التعهدات:</b> {s.commitments}</div>}
      {s.status === 'planned' && <button className="btn btn-sm btn-ghost mt" onClick={onEdit}><Icon name="check" size={16} /> سجّل اللي حصل في الجلسة</button>}
    </div>
  )
}

// ------------------------------------------------------------------ الأسرة
function PartyCard({ p, who, cls }) {
  const tel = (n) => n && <a className="tel" href={`tel:${n.replace(/\s/g, '')}`} dir="ltr"><Icon name="phone" size={14} /> {n}</a>
  return (
    <section className={'card party ' + cls}>
      <div className="party-h">
        <span className="avatar">{(p.full_name || who).trim().charAt(0)}</span>
        <div className="grow">
          <small className="muted">{who}</small>
          <h3>{p.full_name || '—'}</h3>
          {p.birth_date && <small className="muted">{ageFrom(p.birth_date)} سنة</small>}
        </div>
      </div>
      <div className="kv-grid one">
        <Row label="الموبايل" value={tel(p.phone)} />
        <Row label="موبايل تاني" value={tel(p.phone2)} />
        <Row label="الرقم القومي" value={p.national_id} dir="ltr" />
        <Row label="العنوان" value={p.address} />
        <Row label="الشغل" value={p.job} />
        <Row label="المؤهل" value={p.education} />
        <Row label="الكنيسة" value={p.church} />
        <Row label="أب الاعتراف" value={p.confession_father && <>{p.confession_father} {tel(p.confession_father_phone)}</>} />
        <Row label="أقرب قريب" value={p.family_contact && <>{p.family_contact} {tel(p.family_contact_phone)}</>} />
      </div>
      {p.notes && <p className="pre small mt">{p.notes}</p>}
    </section>
  )
}

function FamilyTab({ c, husband, wife }) {
  return (
    <div className="stack">
      <div className="two-col">
        <PartyCard p={husband} who="الزوج" cls="husband" />
        <PartyCard p={wife} who="الزوجة" cls="wife" />
      </div>
      <section className="card">
        <div className="card-h"><h2><Icon name="child" size={18} /> الأولاد ({c.case_children.length})</h2></div>
        {c.case_children.length === 0 ? <p className="muted">مفيش أولاد مسجلين.</p> : (
          <div className="kids">
            {c.case_children.map((k) => (
              <div key={k.id} className={'kid ' + (k.gender === 'f' ? 'f' : 'm')}>
                <b>{k.full_name}</b>
                <small>{[k.birth_date && `${ageFrom(k.birth_date)} سنة`, k.lives_with, k.school].filter(Boolean).join(' · ')}</small>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

// ------------------------------------------------------------------ الآباء
function PriestsTab({ c, pmap, priests, me, isPrimary, isHead, reload, toast }) {
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const onCase = new Set(c.case_priests.map((p) => p.priest_id))
  const avail = (priests || []).filter((p) => !onCase.has(p.id))
  const run = async (fn, msg) => {
    setBusy(true)
    try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="stack">
      <div className="alert alert-info small">
        <Icon name="shield" size={16} /> الملف ده بيظهر للآباء اللي تحت دول بس. أي أب تضيفه لازم يكون عضو في نفس المجلس.
      </div>
      <div className="list card">
        {c.case_priests.map((cp) => {
          const p = pmap[cp.priest_id]
          return (
            <div key={cp.priest_id} className="list-i static">
              <span className="avatar sm">{(p?.full_name || '؟').charAt(0)}</span>
              <span className="grow">
                <b>{p ? priestName(p) : 'أب (مبقاش عضو في المجلس)'}</b>
                <small className="muted">{cp.is_primary ? 'المسؤول الأساسي عن الملف' : 'مشارك'}{cp.priest_id === me.id ? ' — ده إنت' : ''}</small>
              </span>
              {cp.is_primary && <span className="chip chip-gold"><Icon name="star" size={13} /> أساسي</span>}
              {!cp.is_primary && (isPrimary || isHead) && p && (
                <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => api.setCasePrimary(c.id, cp.priest_id), 'اتنقلت المسؤولية')}>اجعله الأساسي</button>
              )}
              {!cp.is_primary && (isPrimary || isHead || cp.priest_id === me.id) && (
                <button className="icon-btn danger" disabled={busy} title={cp.priest_id === me.id ? 'انسحب من الملف' : 'شيله من الملف'}
                  onClick={() => run(async () => {
                    await api.removeCasePriest(c.id, cp.priest_id)
                    if (cp.priest_id === me.id) go('/cases', { replace: true })
                  }, 'اتشال من الملف')}>
                  <Icon name="x" size={18} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <button className="btn btn-primary" onClick={() => setAdding(true)} disabled={avail.length === 0}>
        <Icon name="plus" /> {avail.length ? 'إضافة أب للملف' : 'كل آباء المجلس مضافين'}
      </button>
      <Modal open={adding} title="إضافة أب من المجلس" onClose={() => setAdding(false)}>
        <div className="list">
          {avail.map((p) => (
            <button key={p.id} className="list-i" disabled={busy}
              onClick={() => run(async () => { await api.addCasePriest(c.id, p.id); setAdding(false) }, 'اتضاف للملف')}>
              <span className="avatar sm">{p.full_name.charAt(0)}</span>
              <span className="grow"><b>{priestName(p)}</b>{p.role === 'head' && <small className="muted"> رئيس المجلس</small>}</span>
              <Icon name="plus" size={18} />
            </button>
          ))}
        </div>
      </Modal>
    </div>
  )
}

// ------------------------------------------------------------------ المرفقات
function FilesTab({ caseId, me, isPrimary, toast }) {
  const files = useAsync(() => api.listAttachments(caseId), [caseId])
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(null)
  const inp = useRef(null)
  const upload = async (e) => {
    const list = [...(e.target.files || [])]
    e.target.value = ''
    if (!list.length) return
    setBusy(true)
    try { for (const f of list) await api.uploadAttachment(caseId, f); toast('اترفع'); files.reload() }
    catch (ex) { toast(ex.message, 'err') } finally { setBusy(false) }
  }
  const open = async (a) => {
    try {
      const url = await api.attachmentUrl(a.storage_path)
      api.logAccess(caseId, 'download')
      window.open(url, '_blank', 'noopener')
    } catch (e) { toast(e.message, 'err') }
  }
  return (
    <div className="stack">
      <input ref={inp} type="file" hidden multiple accept="image/*,application/pdf,.doc,.docx" onChange={upload} />
      <button className="btn btn-primary block" disabled={busy} onClick={() => inp.current?.click()}>
        <Icon name="clip" /> {busy ? 'جاري الرفع…' : 'رفع مستند أو صورة'}
      </button>
      <p className="muted small">المرفقات محفوظة في مكان مقفول، وبتتفتح بلينك مؤقت لدقيقة واحدة بس.</p>
      {files.loading && !files.data ? <Spinner /> : (files.data || []).length === 0 ? (
        <Empty icon="clip" title="مفيش مرفقات" text="قسيمة الزواج، خطابات، تقارير… أي مستند يخص الحالة." />
      ) : (
        <div className="list card">
          {files.data.map((a) => (
            <div key={a.id} className="list-i static">
              <span className="file-ic"><Icon name={a.mime?.startsWith('image') ? 'eye' : 'file'} /></span>
              <button className="grow link-like" onClick={() => open(a)}>
                <b>{a.file_name}</b>
                <small className="muted">{fmtDate(a.created_at)} · {fileSize(a.size)}</small>
              </button>
              {(a.uploaded_by === me.id || isPrimary) && (
                <button className="icon-btn danger" onClick={() => setDel(a)} aria-label="حذف"><Icon name="trash" size={18} /></button>
              )}
            </div>
          ))}
        </div>
      )}
      <Confirm open={!!del} danger title="حذف المرفق؟" okText="حذف" text={del?.file_name}
        onClose={() => setDel(null)}
        onOk={async () => { try { await api.deleteAttachment(del); toast('اتحذف'); setDel(null); files.reload() } catch (e) { toast(e.message, 'err') } }} />
    </div>
  )
}

// ------------------------------------------------------------------ الملاحظات
function NotesTab({ caseId, me, pmap, toast }) {
  const notes = useAsync(() => api.listNotes(caseId), [caseId])
  const [body, setBody] = useState('')
  const [priv, setPriv] = useState(true)
  const [busy, setBusy] = useState(false)
  const add = async () => {
    if (!body.trim()) return
    setBusy(true)
    try { await api.addNote(caseId, body.trim(), priv); setBody(''); toast('اتحفظت الملاحظة'); notes.reload() }
    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="stack">
      <section className="card">
        <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="اكتب ملاحظة…" className="w100" />
        <div className="row-between mt">
          <div className="seg sm">
            <button className={priv ? 'on' : ''} onClick={() => setPriv(true)}><Icon name="lock" size={14} /> ليّا أنا بس</button>
            <button className={!priv ? 'on' : ''} onClick={() => setPriv(false)}><Icon name="users" size={14} /> لآباء الملف</button>
          </div>
          <button className="btn btn-primary" disabled={busy || !body.trim()} onClick={add}>حفظ</button>
        </div>
      </section>
      {(notes.data || []).length === 0 && !notes.loading && <p className="muted center-text">مفيش ملاحظات.</p>}
      {(notes.data || []).map((n) => (
        <div key={n.id} className={'note' + (n.is_private ? ' private' : '')}>
          <div className="note-h">
            <span className="chip">{n.is_private ? <><Icon name="lock" size={12} /> خاصة</> : <><Icon name="users" size={12} /> مشتركة</>}</span>
            <small className="muted grow">{n.author_id === me.id ? 'إنت' : priestName(pmap[n.author_id])} · {fmtDateTime(n.created_at)}</small>
            {n.author_id === me.id && (
              <button className="icon-btn danger" onClick={async () => { try { await api.deleteNote(n.id); notes.reload() } catch (e) { toast(e.message, 'err') } }}>
                <Icon name="trash" size={16} />
              </button>
            )}
          </div>
          <p className="pre">{n.body}</p>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ السجل
function LogTab({ caseId, pmap, stageById }) {
  const log = useAsync(() => api.listActivity(caseId), [caseId])
  const who = (id) => pmap[id] ? priestName(pmap[id]) : 'أب'
  const text = (a) => {
    const d = a.details || {}
    switch (a.kind) {
      case 'created': return `فتح الملف رقم ${d.case_no}`
      case 'edit': return 'عدّل بيانات الملف'
      case 'stage': return <>غيّر المرحلة من <b>{stageById(d.from)?.name || '—'}</b> إلى <b>{stageById(d.to)?.name || '—'}</b>{d.note ? <> — {d.note}</> : null}</>
      case 'next_step': return <>حدد الخطوة الجاية: <b>{d.step || '—'}</b>{d.date ? ` (${fmtShortDate(d.date)})` : ''}</>
      case 'session': return d.action === 'add' ? `أضاف ${SESSION_TYPES[d.type] || 'جلسة'} — ${fmtShortDate(d.date)}`
        : d.action === 'delete' ? `حذف جلسة ${fmtShortDate(d.date)}`
        : `غيّر حالة جلسة ${fmtShortDate(d.date)} إلى «${SESSION_STATUS[d.status]}»`
      case 'priest_added': return <>أضاف <b>{who(d.priest_id)}</b> للملف</>
      case 'priest_removed': return <>شال <b>{who(d.priest_id)}</b> من الملف</>
      case 'attachment': return d.action === 'add' ? `رفع مرفق: ${d.name}` : `حذف مرفق: ${d.name}`
      default: return a.kind
    }
  }
  if (log.loading && !log.data) return <Spinner />
  return (
    <div className="activity">
      {(log.data || []).map((a) => (
        <div key={a.id} className={'act act-' + a.kind}>
          <i className="act-dot" />
          <div>
            <div>{text(a)}</div>
            <small className="muted">{who(a.actor_id)} · {fmtDateTime(a.created_at)}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ نوافذ
function StageModal({ c, onClose, onDone }) {
  const { stages, toast } = useApp()
  const [sel, setSel] = useState(c.stage_id)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useMemo(() => stages.filter((s) => s.is_active || s.id === c.stage_id), [stages, c.stage_id])
  return (
    <Modal open title="الحالة وصلت لإيه؟" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        <button className="btn btn-primary" disabled={busy || sel === c.stage_id} onClick={async () => {
          setBusy(true)
          try { await api.setStage(c.id, sel, note); toast('اتغيّرت المرحلة'); onDone() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
        }}>حفظ</button>
      </>}>
      <div className="stage-pick">
        {active.map((s, i) => (
          <button key={s.id} className={'sp' + (sel === s.id ? ' on' : '') + (s.id === c.stage_id ? ' cur' : '')} style={{ '--c': s.color }} onClick={() => setSel(s.id)}>
            <span className="sp-n">{i + 1}</span>
            <span className="grow">{s.name}{s.is_closed && <small> (بتقفل الملف)</small>}</span>
            {s.id === c.stage_id && <small className="muted">الحالية</small>}
          </button>
        ))}
      </div>
      <Field label="ملاحظة على التغيير (اختياري)" full>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: الطرفين وافقوا على جلسة صلح" />
      </Field>
    </Modal>
  )
}

function NextModal({ c, onClose, onDone }) {
  const { toast } = useApp()
  const [step, setStep] = useState(c.next_step || '')
  const [date, setDate] = useState(c.next_step_date || '')
  const [busy, setBusy] = useState(false)
  const quick = ['جلسة استماع للزوج', 'جلسة استماع للزوجة', 'جلسة مشتركة', 'اتصال بأب الاعتراف', 'مقابلة مع الأهل', 'متابعة تليفونية']
  return (
    <Modal open title="الخطوة الجاية" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        <button className="btn btn-primary" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await api.setNextStep(c.id, step, date || null); toast('اتحفظ'); onDone() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
        }}>حفظ</button>
      </>}>
      <div className="pick-chips mb">
        {quick.map((q) => <button key={q} type="button" className={'pchip' + (step === q ? ' on' : '')} onClick={() => setStep(q)}>{q}</button>)}
      </div>
      <div className="form-grid">
        <Field label="الخطوة" full><input value={step} onChange={(e) => setStep(e.target.value)} /></Field>
        <Field label="الميعاد"><input type="date" value={date || ''} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
