import Icon from './Icon'
import { StageChip } from './ui'
import { useApp } from '../lib/store'
import { go } from '../lib/router'
import { PRIORITY, caseLabel, fmtShortDate, relDays, isOverdue, isPrivate } from '../lib/format'

export default function CaseCard({ c }) {
  const { stageById, ptypeById } = useApp()
  const stage = stageById(c.stage_id)
  const pr = PRIORITY[c.priority]
  const shared = (c.case_priests || []).length > 1
  const overdue = !stage?.is_closed && isOverdue(c.next_step_date)
  return (
    <button className={'case-card' + (stage?.is_closed ? ' closed' : '')} onClick={() => go('/case/' + c.id)}
      style={{ '--sc': stage?.color || '#999' }}>
      <div className="cc-top">
        <span className="cc-no">#{c.case_no}</span>
        <StageChip stage={stage} />
        {c.priority !== 'normal' && <span className={'prio ' + pr.cls}>{pr.label}</span>}
        {shared && <span className="cc-shared" title="ملف مشترك"><Icon name="users" size={15} /> {c.case_priests.length}</span>}
      </div>
      <div className="cc-name">{caseLabel(c)}</div>
      {c.title && !isPrivate() && caseLabel(c) !== c.title && <div className="cc-title muted">{c.title}</div>}
      {c.problem_type_ids?.length > 0 && (
        <div className="cc-tags">
          {c.problem_type_ids.slice(0, 3).map((id) => <span key={id} className="tag">{ptypeById(id)?.name || '—'}</span>)}
          {c.problem_type_ids.length > 3 && <span className="tag">+{c.problem_type_ids.length - 3}</span>}
        </div>
      )}
      {c.next_step && !stage?.is_closed && (
        <div className={'cc-next' + (overdue ? ' late' : '')}>
          <Icon name="step" size={15} />
          <span className="grow">{c.next_step}</span>
          {c.next_step_date && <b>{fmtShortDate(c.next_step_date)} · {relDays(c.next_step_date)}</b>}
        </div>
      )}
    </button>
  )
}
