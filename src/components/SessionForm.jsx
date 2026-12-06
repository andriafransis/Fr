import { useState } from 'react'
import { Modal, Field } from './ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { SESSION_TYPES, SESSION_STATUS } from '../lib/format'

const toLocalInput = (iso) => {
  const d = iso ? new Date(iso) : (() => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x })()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function SessionForm({ open, caseId, session, onClose, onSaved }) {
  const { toast } = useApp()
  const [s, setS] = useState(() => ({
    status: 'planned', session_type: 'joint', place: '', attendees: '', summary: '', decisions: '', commitments: '',
    ...(session || {}), when: toLocalInput(session?.session_date),
  }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const f = (k) => (e) => setS((o) => ({ ...o, [k]: e.target.value }))

  const save = async () => {
    if (!s.when) return setErr('حدد التاريخ والوقت')
    setBusy(true); setErr('')
    try {
      await api.saveSession({
        id: session?.id, case_id: caseId, session_date: new Date(s.when).toISOString(), status: s.status,
        session_type: s.session_type, place: s.place || null, attendees: s.attendees || null,
        summary: s.summary || null, decisions: s.decisions || null, commitments: s.commitments || null,
      })
      toast(session ? 'اتحفظت الجلسة' : 'اتضافت الجلسة')
      onSaved()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal open={open} wide title={session ? 'تعديل الجلسة' : 'جلسة / مقابلة جديدة'} onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'جاري الحفظ…' : 'حفظ'}</button>
      </>}>
      {err && <div className="alert alert-err">{err}</div>}
      <div className="form-grid">
        <Field label="التاريخ والوقت" required><input type="datetime-local" value={s.when} onChange={f('when')} /></Field>
        <Field label="نوع الجلسة">
          <select value={s.session_type} onChange={f('session_type')}>
            {Object.entries(SESSION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="الحالة">
          <div className="seg">
            {Object.entries(SESSION_STATUS).map(([k, v]) => (
              <button type="button" key={k} className={s.status === k ? 'on ' + k : ''} onClick={() => setS((o) => ({ ...o, status: k }))}>{v}</button>
            ))}
          </div>
        </Field>
        <Field label="المكان"><input value={s.place || ''} onChange={f('place')} /></Field>
        <Field label="الحضور" full><input value={s.attendees || ''} onChange={f('attendees')} placeholder="الزوج، الزوجة، والدة الزوجة…" /></Field>
        {s.status !== 'planned' && <>
          <Field label="اتقال إيه في الجلسة" full><textarea rows={4} value={s.summary || ''} onChange={f('summary')} /></Field>
          <Field label="القرارات" full><textarea rows={3} value={s.decisions || ''} onChange={f('decisions')} /></Field>
          <Field label="التعهدات / المطلوب من كل طرف" full><textarea rows={3} value={s.commitments || ''} onChange={f('commitments')} /></Field>
        </>}
        {s.status === 'planned' && <p className="muted small full">بعد ما الجلسة تتم، افتحها وغيّر حالتها لـ "تمّت" عشان تكتب اللي اتقال والقرارات.</p>}
      </div>
    </Modal>
  )
}
