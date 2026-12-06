import { useState } from 'react'
import Icon from '../components/Icon'
import { PageHead, Field, Modal } from '../components/ui'
import { InstallButton } from '../components/InstallBanner'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { getLock, setPin, verifyPin, biometricSupported, enableBiometric, disableBiometric } from '../lib/lock'
import { priestName } from '../lib/format'

export default function Settings() {
  const { me, councils, signOut, toast, settings, reloadMe } = useApp()
  const [pw, setPw] = useState({ a: '', b: '' })
  const [pwOpen, setPwOpen] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [profile, setProfile] = useState({ phone: me.phone || '', church: me.church || '' })
  const [bio, setBio] = useState(!!getLock(me.id)?.bio)
  const [busy, setBusy] = useState(false)

  const changePw = async () => {
    if (pw.a.length < 8) return toast('كلمة السر 8 حروف على الأقل', 'err')
    if (pw.a !== pw.b) return toast('كلمتين السر مش زي بعض', 'err')
    setBusy(true)
    try { await api.changePassword(pw.a); toast('اتغيّرت كلمة السر'); setPwOpen(false); setPw({ a: '', b: '' }) }
    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  const toggleBio = async () => {
    if (bio) { disableBiometric(me.id); setBio(false); toast('اتلغت البصمة'); return }
    try { await enableBiometric(me.id, me.full_name); setBio(true); toast('اتفعّلت البصمة') }
    catch { toast('الجهاز ده مش بيدعم البصمة أو اتلغت العملية', 'err') }
  }

  return (
    <div className="page narrow-page">
      <PageHead title="حسابي" />
      <section className="card profile-card">
        <span className="avatar lg">{me.full_name.charAt(0)}</span>
        <div>
          <h2>{priestName(me)}</h2>
          <div className="muted" dir="ltr">@{me.username}</div>
          {me.is_super_admin && <span className="chip chip-gold mt">سوبر أدمن</span>}
        </div>
      </section>

      <InstallButton block />

      {councils.length > 0 && (
        <section className="card">
          <div className="card-h"><h2>مجالسي</h2></div>
          <div className="list">
            {councils.map((c) => (
              <div key={c.id} className="list-i static">
                <Icon name="layers" />
                <span className="grow"><b>{c.name}</b><small className="muted">{c.diocese}</small></span>
                {c.my_role === 'head' && <span className="chip chip-gold">رئيس المجلس</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-h"><h2>بياناتي</h2></div>
        <div className="form-grid">
          <Field label="الموبايل"><input value={profile.phone} dir="ltr" onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} /></Field>
          <Field label="كنيسة الخدمة"><input value={profile.church} onChange={(e) => setProfile((p) => ({ ...p, church: e.target.value }))} /></Field>
        </div>
        <button className="btn btn-ghost mt" onClick={async () => {
          try { await api.updateMyProfile(profile); await reloadMe(); toast('اتحفظ') } catch (e) { toast(e.message, 'err') }
        }}>حفظ</button>
      </section>

      <section className="card">
        <div className="card-h"><h2>الأمان</h2></div>
        <div className="list">
          <button className="list-i" onClick={() => setPinOpen(true)}><Icon name="lock" /><span className="grow"><b>تغيير الرقم السري للبرنامج</b><small className="muted">البرنامج بيتقفل لوحده بعد {settings?.auto_lock_minutes || 5} دقايق</small></span><Icon name="chev" size={16} /></button>
          {biometricSupported() && (
            <button className="list-i" onClick={toggleBio}><Icon name="finger" /><span className="grow"><b>الفتح بالبصمة / الوش</b><small className="muted">{bio ? 'مفعّل على الجهاز ده' : 'مش مفعّل'}</small></span><span className={'switch' + (bio ? ' on' : '')} /></button>
          )}
          <button className="list-i" onClick={() => setPwOpen(true)}><Icon name="key" /><span className="grow"><b>تغيير كلمة سر الحساب</b></span><Icon name="chev" size={16} /></button>
          <button className="list-i danger" onClick={() => signOut(true)}><Icon name="logout" /><span className="grow"><b>تسجيل خروج من الجهاز ده</b></span></button>
        </div>
      </section>
      {settings?.credit && <div className="credit">{settings.credit}</div>}

      <Modal open={pwOpen} title="تغيير كلمة السر" onClose={() => setPwOpen(false)}
        footer={<><button className="btn btn-ghost" onClick={() => setPwOpen(false)}>إلغاء</button><button className="btn btn-primary" disabled={busy} onClick={changePw}>حفظ</button></>}>
        <div className="form-grid">
          <Field label="كلمة السر الجديدة" full><input type="password" dir="ltr" value={pw.a} onChange={(e) => setPw((p) => ({ ...p, a: e.target.value }))} /></Field>
          <Field label="أكّد كلمة السر" full><input type="password" dir="ltr" value={pw.b} onChange={(e) => setPw((p) => ({ ...p, b: e.target.value }))} /></Field>
        </div>
      </Modal>
      {pinOpen && <ChangePin me={me} onClose={() => setPinOpen(false)} toast={toast} />}
    </div>
  )
}

function ChangePin({ me, onClose, toast }) {
  const [old, setOld] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const save = async () => {
    const r = await verifyPin(me.id, old)
    if (!r.ok) return toast('الرقم السري القديم غلط', 'err')
    if (!/^\d{4}$/.test(a)) return toast('الرقم السري 4 أرقام', 'err')
    if (a !== b) return toast('الرقمين مش زي بعض', 'err')
    await setPin(me.id, a); toast('اتغيّر الرقم السري'); onClose()
  }
  const inp = (v, s) => <input type="password" inputMode="numeric" maxLength={4} dir="ltr" value={v} onChange={(e) => s(e.target.value.replace(/\D/g, ''))} />
  return (
    <Modal open title="تغيير الرقم السري" onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>إلغاء</button><button className="btn btn-primary" onClick={save}>حفظ</button></>}>
      <div className="form-grid">
        <Field label="الرقم الحالي" full>{inp(old, setOld)}</Field>
        <Field label="الرقم الجديد">{inp(a, setA)}</Field>
        <Field label="أكّد الرقم الجديد">{inp(b, setB)}</Field>
      </div>
    </Modal>
  )
}
