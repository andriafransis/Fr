import { useState } from 'react'
import { api } from '../lib/api'
import Icon from '../components/Icon'
import { InstallButton } from '../components/InstallBanner'

export default function Login({ settings, onDone }) {
  const [u, setU] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try { await api.signIn(u, pw); await onDone() }
    catch (ex) { setErr(ex.message) }
    finally { setBusy(false) }
  }

  return (
    <div className="auth">
      <div className="auth-art" aria-hidden="true">
        <div className="auth-cross"><Icon name="cross" size={44} stroke={1.6} /></div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-head">
          <h1>{settings?.app_name || 'منظومة المجلس'}</h1>
          <div className="auth-sub">{settings?.app_subtitle || '(المجلس الملّي)'}</div>
          <p className="muted">دخول الآباء الكهنة أعضاء المجلس</p>
        </div>
        {api.mode === 'demo' && (
          <div className="alert alert-info small">
            نسخة تجريبية ببيانات وهمية. اكتب اسم مستخدم: <b>boulos</b> أو <b>mina</b> أو <b>antonios</b> (رئيس المجلس) أو <b>andria</b> (سوبر أدمن)، وأي كلمة سر.
          </div>
        )}
        <label className="field">
          <span className="field-l">اسم المستخدم</span>
          <div className="inp-ic">
            <Icon name="user" size={18} />
            <input value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" dir="ltr"
              autoCapitalize="none" autoCorrect="off" spellCheck="false" required />
          </div>
        </label>
        <label className="field">
          <span className="field-l">كلمة السر</span>
          <div className="inp-ic">
            <Icon name="key" size={18} />
            <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)}
              autoComplete="current-password" dir="ltr" required={api.mode !== 'demo'} />
            <button type="button" className="inp-btn" onClick={() => setShow((s) => !s)} aria-label="إظهار كلمة السر">
              <Icon name="eye" size={18} />
            </button>
          </div>
        </label>
        {err && <div className="alert alert-err">{err}</div>}
        <button className="btn btn-primary block lg" disabled={busy}>{busy ? 'جاري الدخول…' : 'دخول'}</button>
        <div className="auth-note"><Icon name="lock" size={14} /> البيانات سرّية ومشفّرة، وكل أب بيشوف ملفاته بس.</div>
        <InstallButton block ghost />
        {settings?.credit && <div className="credit">{settings.credit}</div>}
      </form>
    </div>
  )
}
