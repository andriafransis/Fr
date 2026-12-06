import { useState } from 'react'
import Icon from './Icon'
import { Modal } from './ui'
import { useInstall } from '../lib/install'

const KEY = 'majlis-install-dismissed'

// زرار/شريط «ثبّت البرنامج» — بيظهر لو البرنامج مفتوح من المتصفح ومش متثبّت
export function InstallButton({ block, ghost }) {
  const ins = useInstall()
  const [help, setHelp] = useState(false)
  if (ins.installed) return null
  const click = async () => { if (ins.canPrompt) await ins.prompt(); else setHelp(true) }
  return (
    <>
      <button type="button" className={'btn ' + (ghost ? 'btn-ghost' : 'btn-primary') + (block ? ' block' : '')} onClick={click}>
        <Icon name="download" size={18} /> ثبّت البرنامج على الجهاز
      </button>
      <InstallHelp open={help} onClose={() => setHelp(false)} ios={ins.ios} />
    </>
  )
}

export default function InstallBanner() {
  const ins = useInstall()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })
  const [help, setHelp] = useState(false)
  if (ins.installed || hidden || (!ins.canPrompt && !ins.ios)) return null
  const close = () => { setHidden(true); try { localStorage.setItem(KEY, '1') } catch { /* */ } }
  return (
    <div className="install-bar">
      <span className="install-ic"><Icon name="download" size={20} /></span>
      <span className="grow">
        <b>ثبّت البرنامج على موبايلك</b>
        <small>يفتح على طول زي أي تطبيق، من غير متصفح</small>
      </span>
      <button className="btn btn-sm btn-primary" onClick={async () => { if (ins.canPrompt) await ins.prompt(); else setHelp(true) }}>تثبيت</button>
      <button className="icon-btn" onClick={close} aria-label="إخفاء"><Icon name="x" size={16} /></button>
      <InstallHelp open={help} onClose={() => setHelp(false)} ios={ins.ios} />
    </div>
  )
}

function InstallHelp({ open, onClose, ios }) {
  return (
    <Modal open={open} title="تثبيت البرنامج" onClose={onClose}>
      {ios ? (
        <ol className="steps">
          <li>افتح اللينك من <b>Safari</b>.</li>
          <li>دوس على زرار <b>المشاركة</b> (المربع اللي طالع منه سهم) تحت.</li>
          <li>اختار <b>Add to Home Screen / إضافة إلى الشاشة الرئيسية</b>.</li>
          <li>دوس <b>Add</b>. هتلاقي أيقونة البرنامج على الشاشة.</li>
        </ol>
      ) : (
        <ol className="steps">
          <li>افتح اللينك من <b>Chrome</b>.</li>
          <li>دوس على <b>⋮</b> (التلات نقط) فوق.</li>
          <li>اختار <b>Install app / تثبيت التطبيق</b> أو <b>Add to Home screen</b>.</li>
          <li>وافق. هتلاقي أيقونة البرنامج على الشاشة.</li>
        </ol>
      )}
    </Modal>
  )
}
