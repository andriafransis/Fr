import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { verifyPin, setPin, biometricSupported, enableBiometric, unlockBiometric, getLock } from '../lib/lock'
import { priestName } from '../lib/format'

const MAX_FAILS = 5

function PinPad({ value, onChange, onSubmit, length = 4 }) {
  const press = (d) => {
    if (value.length >= length) return
    const v = value + d
    onChange(v)
    if (v.length === length) setTimeout(() => onSubmit(v), 80)
  }
  useEffect(() => {
    const k = (e) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') onChange(value.slice(0, -1))
      else if (e.key === 'Enter' && value.length >= 4) onSubmit(value)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <>
      <div className="pin-dots" dir="ltr">
        {Array.from({ length }).map((_, i) => <span key={i} className={i < value.length ? 'on' : ''} />)}
      </div>
      <div className="pinpad" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)}>{d}</button>
        ))}
        <span />
        <button type="button" onClick={() => press('0')}>0</button>
        <button type="button" className="pin-del" onClick={() => onChange(value.slice(0, -1))} aria-label="مسح">⌫</button>
      </div>
    </>
  )
}

export default function LockScreen({ me, settings, onUnlock, onForceLogout }) {
  const [pin, setPinV] = useState('')
  const [err, setErr] = useState('')
  const hasBio = !!getLock(me.id)?.bio

  const tryBio = async () => {
    if (await unlockBiometric(me.id)) onUnlock()
  }
  useEffect(() => { if (hasBio) tryBio() }, []) // eslint-disable-line

  const submit = async (v) => {
    const r = await verifyPin(me.id, v)
    if (r.ok) return onUnlock()
    setPinV('')
    if (r.fails >= MAX_FAILS) return onForceLogout()
    setErr(`الرقم السري غلط — فاضل ${MAX_FAILS - r.fails} محاولات`)
  }

  return (
    <div className="lock">
      <div className="lock-card">
        <div className="lock-ic"><Icon name="lock" size={28} /></div>
        <h2>{settings?.app_name || 'منظومة المجلس'}</h2>
        <p className="muted">{priestName(me)}</p>
        <p className="lock-hint">اكتب الرقم السري</p>
        <PinPad value={pin} onChange={(v) => { setErr(''); setPinV(v) }} onSubmit={submit} />
        {err && <div className="alert alert-err small">{err}</div>}
        {hasBio && (
          <button className="btn btn-ghost" onClick={tryBio}><Icon name="finger" /> افتح بالبصمة</button>
        )}
        <button className="link small" onClick={onForceLogout}>نسيت الرقم؟ خروج ودخول من جديد</button>
      </div>
    </div>
  )
}

export function SetupPin({ me, onDone }) {
  const [step, setStep] = useState(1)
  const [first, setFirst] = useState('')
  const [pin, setPinV] = useState('')
  const [err, setErr] = useState('')
  const [bioStep, setBioStep] = useState(false)

  const submit = async (v) => {
    if (step === 1) { setFirst(v); setPinV(''); setStep(2); return }
    if (v !== first) { setErr('الرقمين مش زي بعض، ابدأ تاني'); setStep(1); setFirst(''); setPinV(''); return }
    await setPin(me.id, v)
    if (biometricSupported()) setBioStep(true)
    else onDone()
  }

  if (bioStep) {
    return (
      <div className="lock">
        <div className="lock-card">
          <div className="lock-ic"><Icon name="finger" size={30} /></div>
          <h2>تفعيل البصمة؟</h2>
          <p className="muted">تقدر تفتح البرنامج ببصمة الصباع أو الوش بدل الرقم السري.</p>
          {err && <div className="alert alert-err small">{err}</div>}
          <button className="btn btn-primary block" onClick={async () => {
            try { await enableBiometric(me.id, me.full_name); onDone() }
            catch { setErr('مقدرناش نفعّل البصمة على الجهاز ده. تقدر تفعّلها بعدين من "حسابي".') }
          }}>فعّل البصمة</button>
          <button className="btn btn-ghost block" onClick={onDone}>بعدين</button>
        </div>
      </div>
    )
  }

  return (
    <div className="lock">
      <div className="lock-card">
        <div className="lock-ic"><Icon name="shield" size={28} /></div>
        <h2>{step === 1 ? 'اعمل رقم سري للبرنامج' : 'اكتب الرقم السري تاني للتأكيد'}</h2>
        <p className="muted small">4 أرقام. البرنامج بيتقفل لوحده لو سبته، وبيتفتح بالرقم ده أو بالبصمة.</p>
        <PinPad key={step} value={pin} onChange={(v) => { setErr(''); setPinV(v) }} onSubmit={submit} />
        {err && <div className="alert alert-err small">{err}</div>}
      </div>
    </div>
  )
}
