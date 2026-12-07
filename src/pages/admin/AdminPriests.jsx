import { useState } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Spinner, ErrorBox, Modal, Field, useAsync } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'
import { priestName, normalize } from '../../lib/format'

const blank = { username: '', password: '', full_name: '', title: 'القس', phone: '', church: '' }

// كلمة سر مؤقتة سهلة القراءة (من غير حروف بتتلخبط زي O و 0)
export function genPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz', N = '23456789'
  const r = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]
  let p = ''
  for (let i = 0; i < 5; i++) p += r(A)
  for (let i = 0; i < 4; i++) p += r(N)
  return p.charAt(0).toUpperCase() + p.slice(1)
}

function shareText(p, password, url) {
  return `سلام ونعمة يا ${p.title === 'الأنبا' ? 'سيدنا' : 'أبونا'} ${p.full_name}\nبيانات الدخول لمنظومة المجلس:\nاللينك: ${url}\nاسم المستخدم: ${p.username}\nكلمة السر المؤقتة: ${password}\nأول ما تدخل البرنامج هيطلب منك تختار كلمة سر جديدة.`
}

function Credentials({ p, password, onClose }) {
  const { toast } = useApp()
  const url = window.location.href.split('#')[0]
  const text = shareText(p, password, url)
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('اتنسخت') } catch { toast('انسخها يدوي', 'err') } }
  return (
    <Modal open title="بيانات الدخول جاهزة" onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>تم</button>
        <a className="btn btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">واتساب</a>
        <button className="btn btn-primary" onClick={copy}><Icon name="file" size={16} /> نسخ الرسالة</button>
      </>}>
      <div className="cred-box">
        <div><small>اسم المستخدم</small><b dir="ltr">{p.username}</b></div>
        <div><small>كلمة السر المؤقتة</small><b dir="ltr">{password}</b></div>
      </div>
      <p className="muted small mt">ابعتها للأب. أول ما يدخل، البرنامج هيجبره يختار كلمة سر جديدة، ومحدش هيعرفها غيره.</p>
    </Modal>
  )
}
const TITLES = ['القس', 'القمص', 'الأنبا', 'الراهب القس', 'الشماس']

export default function AdminPriests() {
  const { toast, me } = useApp()
  const { data, loading, error, reload } = useAsync(async () => {
    const [profiles, councils, members] = await Promise.all([api.listProfiles(), api.listCouncils(), api.listAllMembers()])
    return { profiles, councils, members }
  }, [])
  const [form, setForm] = useState(null)
  const [reset, setReset] = useState(null)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [creds, setCreds] = useState(null)
  const reqs = useAsync(() => api.listPasswordRequests(), [])

  const save = async () => {
    setBusy(true)
    try {
      if (form.id) { await api.adminUsers('update_profile', { user_id: form.id, ...form }); toast('اتحفظ') }
      else {
        await api.adminUsers('create', form)
        setCreds({ p: { ...form, username: form.username.toLowerCase() }, password: form.password })
      }
      setForm(null); reload()
    } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }

  const list = (data?.profiles || []).filter((p) => !q || normalize(p.full_name + ' ' + p.username).includes(normalize(q)))

  return (
    <div className="page">
      <PageHead title="الآباء والحسابات" backTo="/admin" actions={<button className="btn btn-primary" onClick={() => setForm({ ...blank, password: genPassword() })}><Icon name="plus" /> حساب أب جديد</button>} />
      {(reqs.data || []).length > 0 && (
        <section className="card req-card">
          <div className="card-h"><h2><Icon name="key" size={18} /> طلبات «نسيت كلمة السر» ({reqs.data.length})</h2></div>
          <div className="list">
            {reqs.data.map((r) => (
              <div key={r.id} className="list-i static wrap">
                <span className="avatar sm">{(r.profile?.full_name || '؟').charAt(0)}</span>
                <span className="grow">
                  <b>{priestName(r.profile)}</b>
                  <small className="muted"><span dir="ltr">@{r.profile?.username}</span>{r.note ? ` — ${r.note}` : ''}</small>
                </span>
                <span className="li-actions">
                <button className="btn btn-sm btn-primary" onClick={() => setReset({ id: r.profile_id, name: priestName(r.profile), p: r.profile, password: genPassword() })}>كلمة سر مؤقتة</button>
                <button className="icon-btn" title="تجاهل" onClick={async () => { await api.dismissPasswordRequest(r.id).catch(() => {}); reqs.reload() }}><Icon name="x" size={16} /></button>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="searchbar"><Icon name="search" /><input placeholder="بحث بالاسم" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : (
        <div className="list card">
          {list.map((p) => {
            const cs = data.members.filter((m) => m.priest_id === p.id && m.is_active).map((m) => data.councils.find((c) => c.id === m.council_id)?.name).filter(Boolean)
            return (
              <div key={p.id} className={'list-i static wrap' + (p.is_active ? '' : ' off')}>
                <span className="avatar sm">{p.full_name.charAt(0)}</span>
                <span className="grow">
                  <b>{priestName(p)} {p.is_super_admin && <span className="chip chip-gold">سوبر أدمن</span>} {!p.is_active && <span className="chip">موقوف</span>}</b>
                  <small className="muted" dir="auto">@{p.username}{cs.length ? ' · ' + cs.join('، ') : ' · مش عضو في أي مجلس'}</small>
                </span>
                <span className="li-actions">
                <button className="icon-btn" title="تعديل" onClick={() => setForm({ ...blank, ...p, password: '' })}><Icon name="edit" size={18} /></button>
                <button className="icon-btn" title="كلمة سر جديدة" onClick={() => setReset({ id: p.id, name: priestName(p), p, password: genPassword() })}><Icon name="key" size={18} /></button>
                {p.id !== me.id && (
                  <button className={'btn btn-sm ' + (p.is_active ? 'btn-ghost' : 'btn-primary')} disabled={busy} onClick={async () => {
                    setBusy(true)
                    try { await api.adminUsers('set_active', { user_id: p.id, active: !p.is_active }); toast(p.is_active ? 'اتوقف الحساب' : 'اتفعّل الحساب'); reload() }
                    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
                  }}>{p.is_active ? 'إيقاف' : 'تفعيل'}</button>
                )}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {creds && <Credentials p={creds.p} password={creds.password} onClose={() => setCreds(null)} />}
      <p className="muted small mt">بعد ما تعمل الحساب، روح «المجالس» وضيف الأب للمجلس بتاعه. الأب بيدخل باسم المستخدم وكلمة السر اللي إنت حددتها، وبعدين يقدر يغيّرها.</p>

      {form && (
        <Modal open title={form.id ? 'تعديل بيانات الأب' : 'حساب أب جديد'} onClose={() => setForm(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setForm(null)}>إلغاء</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ'}</button></>}>
          <div className="form-grid">
            <Field label="اللقب">
              <select value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}>
                {TITLES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="الاسم" required><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            {!form.id && <>
              <Field label="اسم المستخدم (إنجليزي)" required hint="حروف إنجليزي وأرقام بس، مثلاً: abouna.boulos">
                <input dir="ltr" autoCapitalize="none" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, '') })} />
              </Field>
              <Field label="كلمة سر مؤقتة" required hint="الأب هيغيّرها أول ما يدخل">
                <div className="row-gap">
                  <input dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...form, password: genPassword() })}>توليد</button>
                </div>
              </Field>
            </>}
            <Field label="الموبايل"><input dir="ltr" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="كنيسة الخدمة"><input value={form.church || ''} onChange={(e) => setForm({ ...form, church: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {reset && (
        <Modal open title={`كلمة سر جديدة — ${reset.name}`} onClose={() => setReset(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setReset(null)}>إلغاء</button><button className="btn btn-primary" disabled={busy} onClick={async () => {
            setBusy(true)
            try {
              await api.adminUsers('reset_password', { user_id: reset.id, password: reset.password })
              setCreds({ p: reset.p, password: reset.password }); setReset(null); reqs.reload()
            }
            catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
          }}>حفظ</button></>}>
          <Field label="كلمة سر مؤقتة" full hint="8 حروف على الأقل. الأب هيضطر يغيّرها أول ما يدخل.">
            <div className="row-gap">
              <input dir="ltr" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} />
              <button type="button" className="btn btn-ghost" onClick={() => setReset({ ...reset, password: genPassword() })}>توليد</button>
            </div>
          </Field>
        </Modal>
      )}
    </div>
  )
}
