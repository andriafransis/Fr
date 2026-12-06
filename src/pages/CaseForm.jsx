import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { Field, PageHead, Spinner, ErrorBox, Tabs } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go, back } from '../lib/router'
import { priestName } from '../lib/format'

const emptyParty = {
  full_name: '', national_id: '', birth_date: '', phone: '', phone2: '', address: '', job: '', education: '',
  church: '', confession_father: '', confession_father_phone: '', family_contact: '', family_contact_phone: '', notes: '',
}
const emptyCase = {
  title: '', priority: 'normal', problem_type_ids: [], stage_id: '', summary: '', husband_demands: '', wife_demands: '',
  marriage_date: '', marriage_church: '', marriage_priest: '', separated: false, separation_date: '', living_situation: '',
  previous_attempts: '', source: '', referred_by: '', next_step: '', next_step_date: '', outcome: '',
}
const pick = (obj, tpl) => Object.fromEntries(Object.keys(tpl).map((k) => [k, obj?.[k] ?? tpl[k]]))

export default function CaseForm({ id }) {
  const { council, stages, ptypes, me, toast } = useApp()
  const editing = !!id
  const [loading, setLoading] = useState(editing)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('case')
  const [c, setC] = useState({ ...emptyCase })
  const [h, setH] = useState({ ...emptyParty })
  const [w, setW] = useState({ ...emptyParty })
  const [kids, setKids] = useState([])
  const [priests, setPriests] = useState([])
  const [co, setCo] = useState([])

  useEffect(() => {
    api.councilPriests(council.id).then(setPriests).catch(() => {})
    if (!editing) return
    ;(async () => {
      try {
        const d = await api.getCase(id)
        if (!d) throw new Error('الملف مش موجود أو مش مسموح لك تفتحه')
        setC(pick(d, emptyCase))
        setH(pick(d.case_parties.find((p) => p.side === 'husband'), emptyParty))
        setW(pick(d.case_parties.find((p) => p.side === 'wife'), emptyParty))
        setKids(d.case_children.map((k) => ({ full_name: k.full_name || '', birth_date: k.birth_date || '', gender: k.gender || '', lives_with: k.lives_with || '', school: k.school || '', notes: k.notes || '' })))
      } catch (e) { setError(e) } finally { setLoading(false) }
    })()
  }, [id, editing, council.id])

  const set = (setter) => (k) => (e) => {
    const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e
    setter((o) => ({ ...o, [k]: v }))
  }
  const sc = set(setC), sh = set(setH), sw = set(setW)

  const toggleType = (tid) => setC((o) => ({
    ...o, problem_type_ids: o.problem_type_ids.includes(tid) ? o.problem_type_ids.filter((x) => x !== tid) : [...o.problem_type_ids, tid],
  }))

  const save = async () => {
    if (!editing && asAdmin && co.length === 0) {
      setError(new Error('اختار الأب المسؤول عن الحالة من آباء المجلس (أول أب تختاره هيبقى المسؤول الأساسي)'))
      setTab('follow')
      return
    }
    if (!h.full_name.trim() && !w.full_name.trim() && !c.title.trim()) {
      setError(new Error('اكتب على الأقل اسم الزوج أو الزوجة أو اسم للملف'))
      setTab(h.full_name ? 'wife' : 'husband')
      return
    }
    setBusy(true); setError(null)
    const payload = { caseData: c, husband: h, wife: w, children: kids.filter((k) => k.full_name.trim()), coPriests: co }
    try {
      if (editing) {
        await api.updateCase(id, payload)
        toast('اتحفظت التعديلات')
        back('/case/' + id)
      } else {
        const newId = await api.createCase(council.id, payload)
        toast('اتفتح ملف جديد')
        go('/case/' + newId, { replace: true })
      }
    } catch (e) { setError(e); window.scrollTo(0, 0) } finally { setBusy(false) }
  }

  if (loading) return <Spinner />

  const tabs = [
    { key: 'case', label: 'الملف والمشكلة', icon: 'file' },
    { key: 'husband', label: 'الزوج', icon: 'user' },
    { key: 'wife', label: 'الزوجة', icon: 'user' },
    { key: 'family', label: 'الزواج والأولاد', icon: 'ring' },
    { key: 'follow', label: editing ? 'المتابعة' : 'المتابعة والمشاركة', icon: 'step' },
  ]
  const idx = tabs.findIndex((t) => t.key === tab)
  const others = priests.filter((p) => p.id !== me.id)
  const asAdmin = council.my_role === 'admin'

  return (
    <div className="page form-page">
      <PageHead title={editing ? 'تعديل بيانات الملف' : 'حالة جديدة'} sub={council.name} backTo={editing ? '/case/' + id : '/cases'} />
      <ErrorBox error={error} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      <div className="card form-card">
        {tab === 'case' && (
          <div className="form-grid">
            <Field label="اسم مختصر للملف" hint="اختياري — مثلاً: أسرة م. ف."><input value={c.title} onChange={sc('title')} /></Field>
            <Field label="درجة الأهمية">
              <div className="seg">
                {[['normal', 'عادية'], ['urgent', 'عاجلة'], ['very_urgent', 'عاجلة جداً']].map(([v, l]) => (
                  <button type="button" key={v} className={c.priority === v ? 'on ' + v : ''} onClick={() => sc('priority')(v)}>{l}</button>
                ))}
              </div>
            </Field>
            {!editing && (
              <Field label="المرحلة">
                <select value={c.stage_id} onChange={sc('stage_id')}>
                  <option value="">{stages[0]?.name || 'جديدة'} (افتراضي)</option>
                  {stages.filter((s) => s.is_active && !s.is_closed).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
            )}
            <Field label="الحالة وصلت إزاي؟">
              <input list="sources" value={c.source} onChange={sc('source')} placeholder="أب الاعتراف / محوّلة / الأسرة نفسها…" />
              <datalist id="sources">
                <option value="أب الاعتراف" /><option value="محوّلة من كنيسة أخرى" /><option value="الزوج" /><option value="الزوجة" /><option value="الأهل" />
              </datalist>
            </Field>
            <Field label="محوّلة من (أب / كنيسة)"><input value={c.referred_by} onChange={sc('referred_by')} /></Field>
            <Field label="موضوع الخلاف" full>
              <div className="pick-chips">
                {ptypes.filter((p) => p.is_active || c.problem_type_ids.includes(p.id)).map((p) => (
                  <button type="button" key={p.id} className={'pchip' + (c.problem_type_ids.includes(p.id) ? ' on' : '')} onClick={() => toggleType(p.id)}>
                    {c.problem_type_ids.includes(p.id) && <Icon name="check" size={14} />} {p.name}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="وصف المشكلة" full><textarea rows={5} value={c.summary} onChange={sc('summary')} placeholder="ملخص الخلاف، بدأ إمتى، وإيه اللي وصّل الأمور للمرحلة دي…" /></Field>
            <Field label="وجهة نظر / طلبات الزوج"><textarea rows={3} value={c.husband_demands} onChange={sc('husband_demands')} /></Field>
            <Field label="وجهة نظر / طلبات الزوجة"><textarea rows={3} value={c.wife_demands} onChange={sc('wife_demands')} /></Field>
          </div>
        )}

        {tab === 'husband' && <PartyForm p={h} s={sh} who="الزوج" />}
        {tab === 'wife' && <PartyForm p={w} s={sw} who="الزوجة" />}

        {tab === 'family' && (
          <>
            <div className="form-grid">
              <Field label="تاريخ الزواج"><input type="date" value={c.marriage_date || ''} onChange={sc('marriage_date')} /></Field>
              <Field label="كنيسة الإكليل"><input value={c.marriage_church} onChange={sc('marriage_church')} /></Field>
              <Field label="الأب اللي صلّى الإكليل"><input value={c.marriage_priest} onChange={sc('marriage_priest')} /></Field>
              <Field label="الوضع الحالي للسكن"><input value={c.living_situation} onChange={sc('living_situation')} placeholder="عايشين مع بعض / الزوجة عند أهلها…" /></Field>
              <Field label="منفصلين حالياً؟">
                <label className="toggle big"><input type="checkbox" checked={!!c.separated} onChange={sc('separated')} /> أيوه، منفصلين</label>
              </Field>
              {c.separated && <Field label="من إمتى؟"><input type="date" value={c.separation_date || ''} onChange={sc('separation_date')} /></Field>}
              <Field label="محاولات صلح سابقة" full><textarea rows={3} value={c.previous_attempts} onChange={sc('previous_attempts')} /></Field>
            </div>
            <div className="sub-h">
              <h3><Icon name="child" size={18} /> الأولاد</h3>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setKids((k) => [...k, { full_name: '', birth_date: '', gender: '', lives_with: '', school: '', notes: '' }])}>
                <Icon name="plus" size={16} /> إضافة
              </button>
            </div>
            {kids.length === 0 && <p className="muted small">مفيش أولاد مضافين.</p>}
            {kids.map((k, i) => (
              <div className="kid-row" key={i}>
                <input placeholder="الاسم" value={k.full_name} onChange={(e) => setKids((a) => a.map((x, j) => j === i ? { ...x, full_name: e.target.value } : x))} />
                <input type="date" title="تاريخ الميلاد" value={k.birth_date} onChange={(e) => setKids((a) => a.map((x, j) => j === i ? { ...x, birth_date: e.target.value } : x))} />
                <select value={k.gender} onChange={(e) => setKids((a) => a.map((x, j) => j === i ? { ...x, gender: e.target.value } : x))}>
                  <option value="">النوع</option><option value="m">ولد</option><option value="f">بنت</option>
                </select>
                <input placeholder="عايش مع مين" value={k.lives_with} onChange={(e) => setKids((a) => a.map((x, j) => j === i ? { ...x, lives_with: e.target.value } : x))} />
                <button type="button" className="icon-btn danger" onClick={() => setKids((a) => a.filter((_, j) => j !== i))} aria-label="حذف"><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </>
        )}

        {tab === 'follow' && (
          <div className="form-grid">
            <Field label="الخطوة الجاية" full><input value={c.next_step} onChange={sc('next_step')} placeholder="مثلاً: جلسة استماع للزوجة / اتصال بأب الاعتراف" /></Field>
            <Field label="ميعادها"><input type="date" value={c.next_step_date || ''} onChange={sc('next_step_date')} /></Field>
            {editing && <Field label="النتيجة النهائية (لما الملف يتقفل)" full><textarea rows={3} value={c.outcome} onChange={sc('outcome')} /></Field>}
            {!editing && (
              <Field label={asAdmin ? 'الأب المسؤول والآباء المشاركين' : 'آباء مشاركين في الملف'} full required={asAdmin}
                hint={asAdmin ? 'أول أب تختاره هيبقى المسؤول الأساسي عن الملف.' : 'الملف هيظهر ليك وللآباء اللي تختارهم من نفس المجلس بس. تقدر تضيف أو تشيل بعدين.'}>
                {others.length === 0 ? <p className="muted small">مفيش آباء تانيين في المجلس.</p> : (
                  <div className="pick-chips">
                    {others.map((p) => (
                      <button type="button" key={p.id} className={'pchip' + (co.includes(p.id) ? ' on' : '')}
                        onClick={() => setCo((a) => a.includes(p.id) ? a.filter((x) => x !== p.id) : [...a, p.id])}>
                        {co.includes(p.id) && <Icon name="check" size={14} />} {priestName(p)}{asAdmin && co[0] === p.id && ' (المسؤول)'}
                      </button>
                    ))}
                  </div>
                )}
              </Field>
            )}
          </div>
        )}
      </div>

      <div className="form-actions">
        {idx > 0 && <button className="btn btn-ghost" onClick={() => setTab(tabs[idx - 1].key)}>السابق</button>}
        {idx < tabs.length - 1 && <button className="btn btn-ghost" onClick={() => setTab(tabs[idx + 1].key)}>التالي</button>}
        <span className="grow" />
        <button className="btn btn-primary lg" disabled={busy} onClick={save}>
          <Icon name="check" /> {busy ? 'جاري الحفظ…' : editing ? 'حفظ التعديلات' : 'فتح الملف'}
        </button>
      </div>
    </div>
  )
}

function PartyForm({ p, s, who }) {
  return (
    <div className="form-grid">
      <Field label={`اسم ${who} بالكامل`} full><input value={p.full_name} onChange={s('full_name')} /></Field>
      <Field label="الرقم القومي"><input value={p.national_id} onChange={s('national_id')} inputMode="numeric" dir="ltr" maxLength={14} /></Field>
      <Field label="تاريخ الميلاد"><input type="date" value={p.birth_date || ''} onChange={s('birth_date')} /></Field>
      <Field label="الموبايل"><input value={p.phone} onChange={s('phone')} inputMode="tel" dir="ltr" /></Field>
      <Field label="موبايل تاني"><input value={p.phone2} onChange={s('phone2')} inputMode="tel" dir="ltr" /></Field>
      <Field label="العنوان" full><input value={p.address} onChange={s('address')} /></Field>
      <Field label="الشغل"><input value={p.job} onChange={s('job')} /></Field>
      <Field label="المؤهل"><input value={p.education} onChange={s('education')} /></Field>
      <Field label="الكنيسة التابع لها"><input value={p.church} onChange={s('church')} /></Field>
      <Field label="أب الاعتراف"><input value={p.confession_father} onChange={s('confession_father')} /></Field>
      <Field label="تليفون أب الاعتراف"><input value={p.confession_father_phone} onChange={s('confession_father_phone')} inputMode="tel" dir="ltr" /></Field>
      <Field label="أقرب قريب للتواصل"><input value={p.family_contact} onChange={s('family_contact')} placeholder="الاسم وصلة القرابة" /></Field>
      <Field label="تليفون القريب"><input value={p.family_contact_phone} onChange={s('family_contact_phone')} inputMode="tel" dir="ltr" /></Field>
      <Field label="ملاحظات" full><textarea rows={3} value={p.notes} onChange={s('notes')} /></Field>
    </div>
  )
}
