import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { back } from '../lib/router'

export function Spinner({ label = 'جاري التحميل…' }) {
  return <div className="spinner-wrap"><div className="spinner" /><span>{label}</span></div>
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
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} role="dialog" aria-modal="true">
        <div className="modal-h">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="x" /></button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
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

export function useAsync(fn, deps) {
  const [state, set] = useState({ loading: true, data: null, error: null })
  const run = async () => {
    set((s) => ({ ...s, loading: true, error: null }))
    try { set({ loading: false, data: await fn(), error: null }) }
    catch (e) { set({ loading: false, data: null, error: e }) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run() }, deps)
  return { ...state, reload: run }
}
