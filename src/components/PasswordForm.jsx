import { useState } from 'react'
import Icon from './Icon'
import { api } from '../lib/api'

export function strength(pw) {
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) s++
  return [
    { n: 0, label: '', c: '#e5ddd4' },
    { n: 1, label: 'ضعيفة', c: '#b4232f' },
    { n: 2, label: 'مقبولة', c: '#b7791f' },
    { n: 3, label: 'كويسة', c: '#4d7c55' },
    { n: 4, label: 'قوية جداً', c: '#2f7d4a' },
  ][pw ? Math.max(1, s) : 0]
}

function PwInput({ value, onChange, auto, placeholder }) {
  const [show, setShow] = useState(false)
  return (
    <div className="inp-ic">
      <Icon name="key" size={18} />
      <input type={show ? 'text' : 'password'} dir="ltr" value={value} autoComplete={auto} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="inp-btn" onClick={() => setShow((s) => !s)} aria-label="إظهار"><Icon name="eye" size={18} /></button>
    </div>
  )
}

// فورم تغيير كلمة السر — بيتستخدم في «حسابي» وفي أول دخول
export default function PasswordForm({ onDone, submitLabel = 'حفظ كلمة السر الجديدة', oldLabel = 'كلمة السر الحالية' }) {
  const [oldPw, setOld] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const st = strength(a)
  const rules = [
    [a.length >= 8, '8 حروف أو أرقام على الأقل'],
    [/[A-Za-z]/.test(a) && /\d/.test(a), 'فيها حروف وأرقام'],
    [!!a && a === b, 'الكلمتين زي بعض'],
    [!!a && a !== oldPw, 'مختلفة عن القديمة'],
  ]
  const valid = oldPw && a.length >= 8 && a === b && a !== oldPw

  const submit = async (e) => {
    e.preventDefault()
    if (!valid) { setErr('راجع الشروط اللي تحت'); return }
    setBusy(true); setErr('')
    try { await api.changePassword(oldPw, a); onDone?.() }
    catch (ex) { setErr(ex.message) }
    finally { setBusy(false) }
  }

  return (
    <form className="pw-form" onSubmit={submit}>
      <label className="field"><span className="field-l">{oldLabel}</span><PwInput value={oldPw} onChange={setOld} auto="current-password" /></label>
      <label className="field"><span className="field-l">كلمة السر الجديدة</span><PwInput value={a} onChange={setA} auto="new-password" /></label>
      {a && (
        <div className="pw-meter">
          <div className="pw-bars">{[1, 2, 3, 4].map((i) => <i key={i} style={{ background: i <= st.n ? st.c : undefined }} />)}</div>
          <small style={{ color: st.c }}>{st.label}</small>
        </div>
      )}
      <label className="field"><span className="field-l">أكّد كلمة السر الجديدة</span><PwInput value={b} onChange={setB} auto="new-password" /></label>
      <ul className="pw-rules">
        {rules.map(([ok, t]) => <li key={t} className={ok ? 'ok' : ''}><Icon name={ok ? 'check' : 'x'} size={14} /> {t}</li>)}
      </ul>
      {err && <div className="alert alert-err">{err}</div>}
      <button className="btn btn-primary block lg" disabled={busy || !valid}>{busy ? 'جاري الحفظ…' : submitLabel}</button>
    </form>
  )
}
