import { useState } from 'react'
import Icon from '../../components/Icon'
import { PageHead, Modal, Field, Confirm, Tabs } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'

export default function AdminLookups() {
  const { stages, ptypes, loadLookups, toast } = useApp()
  const [tab, setTab] = useState('stages')
  const [edit, setEdit] = useState(null)
  const [del, setDel] = useState(null)
  const table = tab === 'stages' ? 'case_stages' : 'problem_types'
  const rows = tab === 'stages' ? stages : ptypes

  const save = async () => {
    if (!edit.name?.trim()) return toast('الاسم مطلوب', 'err')
    try { await api.saveLookup(table, { ...edit, sort: Number(edit.sort) || 0 }); await loadLookups(); toast('اتحفظ'); setEdit(null) }
    catch (e) { toast(e.message, 'err') }
  }
  const move = async (r, dir) => {
    const i = rows.findIndex((x) => x.id === r.id), j = i + dir
    if (j < 0 || j >= rows.length) return
    const o = rows[j]
    try {
      await api.saveLookup(table, { id: r.id, sort: o.sort })
      await api.saveLookup(table, { id: o.id, sort: r.sort === o.sort ? r.sort + dir : r.sort })
      await loadLookups()
    } catch (e) { toast(e.message, 'err') }
  }
  const newRow = () => setEdit(tab === 'stages'
    ? { name: '', color: '#7a2335', sort: (rows.at(-1)?.sort || 0) + 10, is_closed: false, is_active: true }
    : { name: '', sort: (rows.at(-1)?.sort || 0) + 10, is_active: true })

  return (
    <div className="page narrow-page">
      <PageHead title="المراحل وأنواع المشاكل" backTo="/admin" actions={<button className="btn btn-primary" onClick={newRow}><Icon name="plus" /> إضافة</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'stages', label: 'مراحل الحالة', icon: 'step' }, { key: 'ptypes', label: 'موضوعات الخلاف', icon: 'list' }]} />
      <p className="muted small mb">{tab === 'stages' ? 'المراحل اللي الحالة بتعدّي عليها بالترتيب. المرحلة «النهائية» بتقفل الملف.' : 'بتظهر كاختيارات لما الأب يفتح ملف جديد.'}</p>
      <div className="list card">
        {rows.map((r, i) => (
          <div key={r.id} className={'list-i static' + (r.is_active ? '' : ' off')}>
            {tab === 'stages' && <span className="color-dot" style={{ background: r.color }} />}
            <span className="grow"><b>{r.name}</b>
              <small className="muted">{r.is_closed ? 'مرحلة نهائية · ' : ''}{r.is_active ? '' : 'مخفية'}</small>
            </span>
            <button className="icon-btn" disabled={i === 0} onClick={() => move(r, -1)} aria-label="لفوق"><Icon name="down" size={16} style={{ transform: 'rotate(180deg)' }} /></button>
            <button className="icon-btn" disabled={i === rows.length - 1} onClick={() => move(r, 1)} aria-label="لتحت"><Icon name="down" size={16} /></button>
            <button className="icon-btn" onClick={() => setEdit({ ...r })}><Icon name="edit" size={18} /></button>
            <button className="icon-btn danger" onClick={() => setDel(r)}><Icon name="trash" size={18} /></button>
          </div>
        ))}
      </div>

      {edit && (
        <Modal open title={edit.id ? 'تعديل' : 'إضافة'} onClose={() => setEdit(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn btn-primary" onClick={save}>حفظ</button></>}>
          <div className="form-grid">
            <Field label="الاسم" full required><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            {tab === 'stages' && <>
              <Field label="اللون"><input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /></Field>
              <Field label="مرحلة نهائية؟"><label className="toggle big"><input type="checkbox" checked={edit.is_closed} onChange={(e) => setEdit({ ...edit, is_closed: e.target.checked })} /> بتقفل الملف</label></Field>
            </>}
            <Field label="ظاهرة؟"><label className="toggle big"><input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> تظهر في الاختيارات</label></Field>
          </div>
        </Modal>
      )}
      <Confirm open={!!del} danger title="حذف؟" okText="حذف"
        text={`«${del?.name}» — لو مستخدمة في ملفات الأفضل تخفيها بدل الحذف.`}
        onClose={() => setDel(null)}
        onOk={async () => {
          try { await api.deleteLookup(table, del.id); await loadLookups(); toast('اتحذف') }
          catch { toast('مستخدمة في ملفات — اتخفت بدل الحذف', 'err'); await api.saveLookup(table, { id: del.id, is_active: false }).catch(() => {}); await loadLookups() }
          setDel(null)
        }} />
    </div>
  )
}
