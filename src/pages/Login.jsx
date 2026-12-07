import { useState } from 'react'
import { api } from '../lib/api'
import Icon from '../components/Icon'
import { InstallButton } from '../components/InstallBanner'
import { Modal } from '../components/ui'

export default function Login({ settings, onDone }) {
  const [u, setU] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [forgot, setForgot] = useState(false)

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
        <button type="button" className="link small forgot" onClick={() => setForgot(true)}>نسيت كلمة السر؟</button>
        {err && <div className="alert alert-err">{err}</div>}
        <button className="btn btn-primary block lg" disabled={busy}>{busy ? 'جاري الدخول…' : 'دخول'}</button>
        <div className="auth-note"><Icon name="lock" size={14} /> البيانات سرّية ومشفّرة، وكل أب بيشوف ملفاته بس.</div>
        <InstallButton block ghost />
        {forgot && <ForgotModal initial={u} phone={settings?.support_phone} onClose={() => setForgot(false)} />}
        {settings?.credit && <div className="credit">{settings.credit}</div>}
      </form>
    </div>
  )
}

function ForgotModal({ initial, phone, onClose }) {
  const [u, setU] = useState(initial || '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState('')
  const send = async () => {
    if (!u.trim()) return setErr('اكتب اسم المستخدم')
    setBusy(true); setErr('')
    try { await api.requestPasswordReset(u, note); setSent(true) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal open title="نسيت كلمة السر" onClose={onClose}
      footer={sent ? <button className="btn btn-primary" onClick={onClose}>تمام</button> : <>
        <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        <button className="btn btn-primary" disabled={busy} onClick={send}>{busy ? '…' : 'ابعت الطلب'}</button>
      </>}>
      {sent ? (
        <div className="center-text">
          <div className="empty-ic"><Icon name="check" size={30} /></div>
          <h3>الطلب وصل للمسؤول</h3>
          <p className="muted mt">هيعملك كلمة سر مؤقتة ويبعتهالك. أول ما تدخل بيها، البرنامج هيطلب منك تختار كلمة سر جديدة.</p>
          {phone && <p className="mt">للتواصل السريع: <a className="tel" href={`tel:${phone}`} dir="ltr">{phone}</a></p>}
        </div>
      ) : (
        <div className="form-grid">
          <p className="muted small full">علشان الأمان، كلمة السر بيعيد تعيينها السوبر أدمن بس. اكتب اسم المستخدم بتاعك وهيوصله طلب.</p>
          <label className="field full"><span className="field-l">اسم المستخدم</span>
            <input dir="ltr" value={u} onChange={(e) => setU(e.target.value)} autoCapitalize="none" />
          </label>
          <label className="field full"><span className="field-l">رسالة (اختياري)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: رقم موبايلي اللي هتتواصل عليه" />
          </label>
          {err && <div className="alert alert-err full">{err}</div>}
          {phone && <p className="muted small full">أو كلّم المسؤول مباشرة: <span dir="ltr">{phone}</span></p>}
        </div>
      )}
    </Modal>
  )
}
