import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { back } from '../lib/router'

export function Spinner({ label = 'جاري التحميل…' }) {
  return <div className="spinner-wrap"><div className="spinner" /><span>{label}</span></div>
}

export function Skeleton({ h = 16, w = '100%', r = 8, style }) {
  return <span className="skel" style={{ height: h, width: w, borderRadius: r, ...style }} />
}

export function SkelCards({ n = 4 }) {
  return (
    <div className="cards-grid">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="case-card skel-card">
          <div className="cc-top"><Skeleton w={34} h={14} /><Skeleton w={80} h={20} r={99} /></div>
          <Skeleton h={18} w="80%" />
          <Skeleton h={13} w="45%" />
          <div className="cc-top"><Skeleton w={70} h={20} /><Skeleton w={60} h={20} /></div>
        </div>
      ))}
    </div>
  )
}

export function SkelPage() {
  return (
    <div className="page">
      <Skeleton h={150} r={22} />
      <div className="stats">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={96} r={16} />)}</div>
      <Skeleton h={44} r={14} />
      <SkelCards n={2} />
    </div>
  )
}

export function Empty({ icon = 'folder', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-ic"><Icon name={icon} size={30} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="alert alert-err">
      <Icon name="alert" size={18} />
      <span>{String(error.message || error)}</span>
      {onRetry && <button className="btn btn-sm btn-ghost" onClick={onRetry}>حاول تاني</button>}
    </div>
  )
}

export function PageHead({ title, sub, backTo, actions }) {
  return (
    <div className="page-head">
      {backTo !== undefined && (
        <button className="icon-btn" onClick={() => back(backTo || '/')} aria-label="رجوع">
          <Icon name="back" />
        </button>
      )}
      <div className="page-head-t">
        <h1>{title}</h1>
        {sub && <div className="page-sub">{sub}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', k)
    document.body.classList.add('no-scroll')
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('no-scroll') }
  }, [open, onClose])
  if (!open) return null
  // بيترسم مباشرة في body عشان ما يتأثرش بأي عنصر أب (زي الهيدر الثابت)
  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} role="dialog" aria-modal="true">
        <div className="modal-h">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="x" /></button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Confirm({ open, title, text, danger, okText = 'تأكيد', onOk, onClose }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} title={title} onClose={onClose}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>إلغاء</button>
        <button className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} disabled={busy}
          onClick={async () => { setBusy(true); try { await onOk() } finally { setBusy(false) } }}>
          {busy ? '…' : okText}
        </button>
      </>}>
      <p className="muted">{text}</p>
    </Modal>
  )
}

export function Field({ label, hint, children, full, required }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      <span className="field-l">{label}{required && <b className="req">*</b>}</span>
      {children}
      {hint && <span className="field-h">{hint}</span>}
    </label>
  )
}

export function Tabs({ tabs, value, onChange }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current?.querySelector('.tab.on')
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [value])
  return (
    <div className="tabs" ref={ref} role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" className={'tab' + (value === t.key ? ' on' : '')} onClick={() => onChange(t.key)}>
          {t.icon && <Icon name={t.icon} size={16} />}
          <span>{t.label}</span>
          {t.count != null && t.count > 0 && <em className="tab-c">{t.count}</em>}
        </button>
      ))}
    </div>
  )
}

export function StageChip({ stage }) {
  if (!stage) return <span className="chip">—</span>
  return <span className="chip stage" style={{ '--c': stage.color }}>{stage.name}</span>
}

export function Toasts({ items }) {
  return (
    <div className="toasts">
      {items.map((t) => (
        <div key={t.id} className={'toast toast-' + (t.type || 'ok')}>
          <Icon name={t.type === 'err' ? 'alert' : 'check'} size={18} />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  )
}

export function Row({ label, value, dir }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <div className="kv">
      <span className="kv-l">{label}</span>
      <span className="kv-v" dir={dir}>{value}</span>
    </div>
  )
}

// تحميل بيانات بأمان: بيتجاهل الردود القديمة، وما بيحدّثش شاشة اتقفلت
export function useAsync(fn, deps) {
  const [state, set] = useState({ loading: true, data: null, error: null })
  const seq = useRef(0)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const run = async () => {
    const my = ++seq.current
    set((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fn()
      if (alive.current && my === seq.current) set({ loading: false, data, error: null })
    } catch (e) {
      if (alive.current && my === seq.current) set((s) => ({ loading: false, data: s.data, error: e }))
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run() }, deps)
  // تحديث تلقائي لما ترجع للبرنامج أو النت يرجع (عشان تشوف آخر تعديلات الآباء التانيين)
  const runRef = useRef(run); runRef.current = run
  useEffect(() => {
    const on = () => runRef.current()
    window.addEventListener('majlis:refresh', on)
    return () => window.removeEventListener('majlis:refresh', on)
  }, [])
  return { ...state, reload: run }
}

// حالة الاتصال بالنت
export function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false)
    window.addEventListener('online', a); window.addEventListener('offline', b)
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) }
  }, [])
  return on
}
