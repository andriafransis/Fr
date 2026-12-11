import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon'
import { StageChip } from './ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { normalize, caseLabel } from '../lib/format'

// بحث سريع في كل ملفات المجلس — من أي شاشة (أو Ctrl+K)
export default function QuickSearch() {
  const { council, stageById } = useApp()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [cases, setCases] = useState(null)
  const [idx, setIdx] = useState(0)
  const inp = useRef(null)

  useEffect(() => {
    const k = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true) }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  useEffect(() => {
    if (!open || !council) return
    setQ(''); setIdx(0); setCases(null)
    api.listCases(council.id).then(setCases).catch(() => setCases([]))
    setTimeout(() => inp.current?.focus(), 50)
  }, [open, council])

  const res = useMemo(() => {
    if (!cases) return []
    const nq = normalize(q)
    if (!nq) return cases.slice(0, 8)
    return cases.filter((c) => {
      const hay = normalize([c.case_no, c.title, c.next_step, ...(c.case_parties || []).flatMap((p) => [p.full_name, p.phone])].join(' '))
      return nq.split(/\s+/).every((w) => hay.includes(w))
    }).slice(0, 12)
  }, [cases, q])

  const pick = (c) => { setOpen(false); go('/case/' + c.id) }
  if (!council) return null
  return (
    <>
      <button className="bell" onClick={() => setOpen(true)} aria-label="بحث سريع" title="بحث سريع (Ctrl+K)"><Icon name="search" size={19} /></button>
      {open && (
        <div className="qs-bg" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="qs" role="dialog">
            <div className="qs-in">
              <Icon name="search" />
              <input ref={inp} value={q} placeholder="اسم، تليفون، رقم ملف…" onChange={(e) => { setQ(e.target.value); setIdx(0) }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false)
                  if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, res.length - 1)) }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
                  if (e.key === 'Enter' && res[idx]) pick(res[idx])
                }} />
              <kbd className="hide-sm">Esc</kbd>
            </div>
            <div className="qs-list">
              {!cases ? <p className="muted pad center-text">جاري التحميل…</p>
                : res.length === 0 ? <p className="muted pad center-text">مفيش نتايج</p>
                : res.map((c, i) => (
                  <button key={c.id} className={'qs-i' + (i === idx ? ' on' : '')} onMouseEnter={() => setIdx(i)} onClick={() => pick(c)}>
                    <span className="cc-no">#{c.case_no}</span>
                    <span className="grow"><b>{caseLabel(c)}</b>{c.next_step && <small className="muted">{c.next_step}</small>}</span>
                    <StageChip stage={stageById(c.stage_id)} />
                  </button>
                ))}
            </div>
            {!q && <div className="qs-foot muted small">آخر الملفات اللي اتحدّثت — اكتب للبحث</div>}
          </div>
        </div>
      )}
    </>
  )
}
