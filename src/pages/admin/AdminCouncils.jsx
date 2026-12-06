import { useState } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Spinner, ErrorBox, Modal, Field, Confirm, Empty, useAsync } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'
import { priestName } from '../../lib/format'

const blank = { name: '', diocese: '', location: '', meeting_day: '', notes: '', is_active: true }

export default function AdminCouncils() {
  const { toast, reloadMe } = useApp()
  const { data, loading, error, reload } = useAsync(async () => {
    const [councils, profiles, members] = await Promise.all([api.listCouncils(), api.listProfiles(), api.listAllMembers()])
    return { councils, profiles, members }
  }, [])
  const [edit, setEdit] = useState(null)
  const [members, setMembers] = useState(null)
  const [del, setDel] = useState(null)

  const save = async () => {
    if (!edit.name.trim()) return toast('اسم المجلس مطلوب', 'err')
    try { await api.saveCouncil(edit); toast('اتحفظ'); setEdit(null); reload() } catch (e) { toast(e.message, 'err') }
  }

  return (
    <div className="page">
      <PageHead title="المجالس" backTo="/admin" actions={<button className="btn btn-primary" onClick={() => setEdit({ ...blank })}><Icon name="plus" /> مجلس جديد</button>} />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : data.councils.length === 0 ? (
        <Empty icon="layers" title="مفيش مجالس" text="ابدأ بإضافة مجلس (مثلاً: مجلس إيبارشية عين شمس) وبعدين ضيف الآباء أعضاء المجلس."
          action={<button className="btn btn-primary" onClick={() => setEdit({ ...blank })}>إضافة مجلس</button>} />
      ) : (
        <div className="cards-grid">
          {data.councils.map((c) => {
            const mem = data.members.filter((m) => m.council_id === c.id)
            return (
              <section key={c.id} className={'card council-card' + (c.is_active ? '' : ' off')}>
                <div className="card-h">
                  <h2>{c.name}</h2>
                  {!c.is_active && <span className="chip">موقوف</span>}
                </div>
                <div className="muted small">{[c.diocese, c.location, c.meeting_day && `يوم ${c.meeting_day}`].filter(Boolean).join(' · ') || '—'}</div>
                <div className="avatars mt">
                  {mem.filter((m) => m.is_active).map((m) => {
                    const p = data.profiles.find((x) => x.id === m.priest_id)
                    return <span key={m.priest_id} className={'mini-p' + (m.role === 'head' ? ' head' : '')} title={priestName(p)}>{priestName(p)}{m.role === 'head' && ' ★'}</span>
                  })}
                  {mem.length === 0 && <span className="muted small">مفيش آباء</span>}
                </div>
                <div className="row-actions">
                  <button className="btn btn-sm btn-primary" onClick={() => setMembers(c)}><Icon name="users" size={16} /> الآباء الأعضاء</button>
                  <button className="btn btn-sm btn-ghost" onClick={() => setEdit({ ...c })}><Icon name="edit" size={16} /> تعديل</button>
                  <button className="icon-btn danger" onClick={() => setDel(c)}><Icon name="trash" size={18} /></button>
                </div>
              </section>
            )
          })}
        </div>
      )}

      {edit && (
        <Modal open title={edit.id ? 'تعديل المجلس' : 'مجلس جديد'} onClose={() => setEdit(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn btn-primary" onClick={save}>حفظ</button></>}>
          <div className="form-grid">
            <Field label="اسم المجلس" full required><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="مجلس إيبارشية عين شمس" /></Field>
            <Field label="الإيبارشية / القطاع"><input value={edit.diocese || ''} onChange={(e) => setEdit({ ...edit, diocese: e.target.value })} /></Field>
            <Field label="يوم الانعقاد"><input value={edit.meeting_day || ''} onChange={(e) => setEdit({ ...edit, meeting_day: e.target.value })} placeholder="الثلاثاء" /></Field>
            <Field label="مكان الانعقاد" full><input value={edit.location || ''} onChange={(e) => setEdit({ ...edit, location: e.target.value })} /></Field>
            <Field label="ملاحظات" full><textarea rows={2} value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
            {edit.id && <Field label="الحالة"><label className="toggle big"><input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> المجلس شغّال</label></Field>}
          </div>
          {edit.id && !edit.is_active && <p className="alert alert-err small">لو المجلس موقوف، كل الآباء فيه مش هيقدروا يفتحوا ملفاته لحد ما يرجع يشتغل.</p>}
        </Modal>
      )}

      {members && <MembersModal council={members} data={data} onClose={() => setMembers(null)} onChange={() => { reload(); reloadMe() }} />}

      <Confirm open={!!del} danger title="حذف المجلس؟" okText="حذف" text={`${del?.name} — مينفعش يتحذف لو فيه ملفات. الأفضل توقفه.`}
        onClose={() => setDel(null)}
        onOk={async () => { try { await api.deleteCouncil(del.id); toast('اتحذف'); setDel(null); reload() } catch (e) { toast(e.message, 'err'); setDel(null) } }} />
    </div>
  )
}

function MembersModal({ council, data, onClose, onChange }) {
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)
  const priests = data.profiles.filter((p) => !p.is_super_admin || data.members.some((m) => m.priest_id === p.id))
  const memberOf = (pid) => data.members.find((m) => m.council_id === council.id && m.priest_id === pid)
  const run = async (fn) => { setBusy(true); try { await fn(); onChange() } catch (e) { toast(e.message, 'err') } finally { setBusy(false) } }
  return (
    <Modal open wide title={`آباء ${council.name}`} onClose={onClose}>
      <p className="muted small mb">الأب العضو يقدر يضيف حالات ويتشارك في ملفات مع آباء نفس المجلس. رئيس المجلس بيشوف كل ملفات المجلس.</p>
      {priests.length === 0 && <p className="muted">مفيش حسابات آباء. اعمل حسابات من صفحة «الآباء والحسابات».</p>}
      <div className="list">
        {priests.map((p) => {
          const m = memberOf(p.id)
          const on = m?.is_active
          return (
            <div key={p.id} className={'list-i static' + (on ? ' on' : '')}>
              <span className="avatar sm">{p.full_name.charAt(0)}</span>
              <span className="grow"><b>{priestName(p)}</b><small className="muted">{p.church || ''}{!p.is_active && ' — حساب موقوف'}</small></span>
              {on && (
                <select value={m.role} disabled={busy} onChange={(e) => run(() => api.setMember(council.id, p.id, { role: e.target.value, is_active: true }))}>
                  <option value="member">عضو</option>
                  <option value="head">رئيس المجلس</option>
                </select>
              )}
              <button className={'btn btn-sm ' + (on ? 'btn-ghost' : 'btn-primary')} disabled={busy}
                onClick={() => run(() => on ? api.setMember(council.id, p.id, { is_active: false, role: m.role }) : api.setMember(council.id, p.id, { is_active: true, role: m?.role || 'member' }))}>
                {on ? 'شيل من المجلس' : 'ضيف للمجلس'}
              </button>
            </div>
          )
        })}
      </div>
      <p className="muted small mt">لما تشيل أب من المجلس، بيفقد الوصول لكل ملفات المجلس فوراً، وملفاته بتفضل محفوظة للآباء التانيين المشاركين فيها.</p>
    </Modal>
  )
}
