import { useMemo } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Spinner, ErrorBox, useAsync } from '../../components/ui'
import { api } from '../../lib/api'
import { go } from '../../lib/router'

const LINKS = [
  ['/admin/councils', 'layers', 'المجالس', 'إضافة مجلس وتحديد الآباء الأعضاء ورئيس المجلس'],
  ['/admin/priests', 'users', 'الآباء والحسابات', 'إنشاء حساب لكل أب، كلمة السر، الإيقاف'],
  ['/admin/lookups', 'list', 'المراحل وأنواع المشاكل', 'تعديل مراحل الحالة وموضوعات الخلاف'],
  ['/admin/log', 'eye', 'سجل الدخول على الملفات', 'مين فتح أو طبع أي ملف وإمتى'],
  ['/admin/settings', 'settings', 'إعدادات البرنامج', 'الاسم، مدة القفل التلقائي، سطر الحقوق'],
]

export default function AdminHome() {
  const { data, loading, error, reload } = useAsync(async () => {
    const [stats, profiles, councils, reqs] = await Promise.all([api.councilStats(), api.listProfiles(), api.listCouncils(),
      api.listPasswordRequests().catch(() => [])])
    return { stats, profiles, councils, reqs }
  }, [])

  const byCouncil = useMemo(() => {
    if (!data) return []
    const m = new Map()
    data.stats.forEach((r) => {
      if (!m.has(r.council_id)) m.set(r.council_id, { name: r.council_name, total: 0, rows: [] })
      const x = m.get(r.council_id); x.total += Number(r.cases_count); x.rows.push(r)
    })
    return [...m.values()]
  }, [data])

  return (
    <div className="page">
      <PageHead title="لوحة الإدارة" sub="السوبر أدمن" />
      <div className="alert alert-info small">
        <Icon name="shield" size={16} /> كسوبر أدمن بتدير المجالس والحسابات، وبتشوف وتعدّل كل الحالات في كل المجالس (اختار المجلس من فوق). الآباء كل واحد بيشوف حالاته بس.
      </div>
      <div className="admin-links">
        {LINKS.map(([to, ic, t, d]) => (
          <button key={to} className="admin-link" onClick={() => go(to)}>
            <span className="al-ic"><Icon name={ic} /></span>
            <span className="grow"><b>{t}</b><small>{d}</small></span>
            {to === '/admin/priests' && data?.reqs?.length > 0 && <span className="badge">{data.reqs.length} طلب</span>}
            <Icon name="chev" size={16} />
          </button>
        ))}
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Spinner /> : data && (
        <>
          <div className="stats">
            <div className="stat"><span className="stat-ic"><Icon name="layers" /></span><b>{data.councils.length}</b><span>مجلس</span></div>
            <div className="stat s-blue"><span className="stat-ic"><Icon name="users" /></span><b>{data.profiles.filter((p) => !p.is_super_admin && p.is_active).length}</b><span>أب فعّال</span></div>
            <div className="stat s-amber"><span className="stat-ic"><Icon name="folder" /></span><b>{byCouncil.reduce((a, c) => a + c.total, 0)}</b><span>ملف إجمالي</span></div>
          </div>
          {byCouncil.map((c) => (
            <section key={c.name} className="card">
              <div className="card-h"><h2>{c.name}</h2><span className="chip">{c.total} ملف</span></div>
              <div className="stage-bars">
                {c.rows.map((r) => (
                  <div key={r.stage_id} className="stage-bar static">
                    <span className="sb-name">{r.stage_name}</span>
                    <span className="sb-track"><i style={{ width: `${c.total && r.cases_count ? Math.max(3, (r.cases_count / c.total) * 100) : 0}%` }} /></span>
                    <b>{r.cases_count}</b>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
