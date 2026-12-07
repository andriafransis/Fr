import { useState } from 'react'
import { PageHead, Field } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'

export default function AdminSettings() {
  const { settings, setSettings, toast } = useApp()
  const [s, setS] = useState({
    app_name: settings?.app_name || '', app_subtitle: settings?.app_subtitle || '',
    credit: settings?.credit || '', auto_lock_minutes: settings?.auto_lock_minutes || 5, support_phone: settings?.support_phone || '',
  })
  const [busy, setBusy] = useState(false)
  const f = (k) => (e) => setS((o) => ({ ...o, [k]: e.target.value }))
  const save = async () => {
    setBusy(true)
    try {
      const patch = { ...s, auto_lock_minutes: Math.min(120, Math.max(1, Number(s.auto_lock_minutes) || 5)) }
      await api.updateSettings(patch)
      setSettings((o) => ({ ...o, ...patch })); toast('اتحفظت الإعدادات')
    } catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="page narrow-page">
      <PageHead title="إعدادات البرنامج" backTo="/admin" />
      <section className="card">
        <div className="form-grid">
          <Field label="اسم البرنامج" full><input value={s.app_name} onChange={f('app_name')} /></Field>
          <Field label="السطر اللي تحت الاسم" full hint="بيظهر بين قوسين تحت الاسم"><input value={s.app_subtitle} onChange={f('app_subtitle')} /></Field>
          <Field label="القفل التلقائي بعد (دقيقة)"><input type="number" min={1} max={120} value={s.auto_lock_minutes} onChange={f('auto_lock_minutes')} /></Field>
          <Field label="تليفون المسؤول" hint="بيظهر للأب لو اختار «نسيت كلمة السر؟»"><input dir="ltr" value={s.support_phone} onChange={f('support_phone')} /></Field>
          <Field label="سطر الحقوق" full><input value={s.credit} onChange={f('credit')} dir="auto" /></Field>
        </div>
        <button className="btn btn-primary mt" disabled={busy} onClick={save}>حفظ</button>
      </section>
    </div>
  )
}
