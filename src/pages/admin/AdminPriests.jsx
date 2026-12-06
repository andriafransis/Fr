import { useState } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Spinner, ErrorBox, Modal, Field, useAsync } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'
import { priestName, normalize } from '../../lib/format'

const blank = { username: '', password: '', full_name: '', title: 'القس', phone: '', church: '' }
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

  const save = async () => {
    setBusy(true)
    try {
      if (form.id) await api.adminUsers('update_profile', { user_id: form.id, ...form })
      else await api.adminUsers('create', form)
      toast(form.id ? 'اتحفظ' : 'اتعمل الحساب')
      setForm(null); reload()
    } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }

  const list = (data?.profiles || []).filter((p) => !q || normalize(p.full_name + ' ' + p.username).includes(normalize(q)))

  return (
    <div className="page">
      <PageHead title="الآباء والحسابات" backTo="/admin" actions={<button className="btn btn-primary" onClick={() => setForm({ ...blank })}><Icon name="plus" /> حساب أب جديد</button>} />
      <div className="searchbar"><Icon name="search" /><input placeholder="بحث بالاسم" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : (
        <div className="list card">
          {list.map((p) => {
            const cs = data.members.filter((m) => m.priest_id === p.id && m.is_active).map((m) => data.councils.find((c) => c.id === m.council_id)?.name).filter(Boolean)
            return (
              <div key={p.id} className={'list-i static' + (p.is_active ? '' : ' off')}>
                <span className="avatar sm">{p.full_name.charAt(0)}</span>
                <span className="grow">
                  <b>{priestName(p)} {p.is_super_admin && <span className="chip chip-gold">سوبر أدمن</span>} {!p.is_active && <span className="chip">موقوف</span>}</b>
                  <small className="muted" dir="auto">@{p.username}{cs.length ? ' · ' + cs.join('، ') : ' · مش عضو في أي مجلس'}</small>
                </span>
                <button className="icon-btn" title="تعديل" onClick={() => setForm({ ...blank, ...p, password: '' })}><Icon name="edit" size={18} /></button>
                <button className="icon-btn" title="كلمة سر جديدة" onClick={() => setReset({ id: p.id, name: priestName(p), password: '' })}><Icon name="key" size={18} /></button>
                {p.id !== me.id && (
                  <button className={'btn btn-sm ' + (p.is_active ? 'btn-ghost' : 'btn-primary')} disabled={busy} onClick={async () => {
                    setBusy(true)
                    try { await api.adminUsers('set_active', { user_id: p.id, active: !p.is_active }); toast(p.is_active ? 'اتوقف الحساب' : 'اتفعّل الحساب'); reload() }
                    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
                  }}>{p.is_active ? 'إيقاف' : 'تفعيل'}</button>
                )}
              </div>
            )
          })}
        </div>
      )}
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
              <Field label="كلمة السر" required hint="8 حروف على الأقل">
                <input dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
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
            try { await api.adminUsers('reset_password', { user_id: reset.id, password: reset.password }); toast('اتغيّرت كلمة السر'); setReset(null) }
            catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
          }}>حفظ</button></>}>
          <Field label="كلمة السر الجديدة" full hint="8 حروف على الأقل — ابعتها للأب وقوله يغيّرها من «حسابي»">
            <input dir="ltr" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} />
          </Field>
        </Modal>
      )}
    </div>
  )
}
