import { useMemo, useState } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Spinner, ErrorBox, Empty, useAsync } from '../../components/ui'
import { api } from '../../lib/api'
import { fmtDateTime, normalize } from '../../lib/format'

const ACT = { view: ['فتح', 'eye'], print: ['طباعة', 'print'], download: ['تحميل مرفق', 'clip'] }

export default function AdminLog() {
  const { data, loading, error, reload } = useAsync(() => api.accessLog(500), [])
  const [q, setQ] = useState('')
  const rows = useMemo(() => (data || []).filter((r) => !q || normalize(`${r.priest_name} ${r.council_name} ${r.case_no}`).includes(normalize(q))), [data, q])
  return (
    <div className="page">
      <PageHead title="سجل الدخول على الملفات" sub="آخر 500 عملية" backTo="/admin" />
      <div className="searchbar"><Icon name="search" /><input placeholder="بحث باسم الأب أو المجلس أو رقم الملف" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : rows.length === 0 ? <Empty icon="eye" title="مفيش سجل" /> : (
        <div className="table-wrap card">
          <table className="tbl">
            <thead><tr><th>الوقت</th><th>الأب</th><th>العملية</th><th>المجلس</th><th>رقم الملف</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="nowrap">{fmtDateTime(r.at)}</td>
                  <td>{[r.priest_title, r.priest_name].filter(Boolean).join(' ') || '—'}</td>
                  <td><span className="chip"><Icon name={ACT[r.action]?.[1]} size={13} /> {ACT[r.action]?.[0] || r.action}</span></td>
                  <td>{r.council_name || '—'}</td>
                  <td>{r.case_no ? '#' + r.case_no : 'محذوف'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
