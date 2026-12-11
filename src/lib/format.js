const LOCALE = 'ar-EG-u-nu-latn'

export const fmtDate = (d) => d ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d)) : '—'
export const fmtShortDate = (d) => d ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(new Date(d)) : '—'
export const fmtDay = (d) => d ? new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d)) : '—'
export const fmtTime = (d) => d ? new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' }).format(new Date(d)) : ''
export const fmtDateTime = (d) => d ? `${fmtDate(d)} — ${fmtTime(d)}` : '—'

export function relDays(d) {
  if (!d) return ''
  const a = new Date(); a.setHours(0, 0, 0, 0)
  const b = new Date(d); b.setHours(0, 0, 0, 0)
  const n = Math.round((b - a) / 86400000)
  if (n === 0) return 'النهارده'
  if (n === 1) return 'بكره'
  if (n === -1) return 'امبارح'
  if (n > 1) return `بعد ${n} يوم`
  return `من ${-n} يوم`
}

export const isOverdue = (d) => {
  if (!d) return false
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return new Date(d) < t
}

export function ageFrom(d) {
  if (!d) return ''
  const b = new Date(d), n = new Date()
  let a = n.getFullYear() - b.getFullYear()
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--
  return a >= 0 ? a : ''
}

export function yearsSince(d) {
  if (!d) return ''
  const y = ageFrom(d)
  return y === '' ? '' : y === 0 ? 'أقل من سنة' : `${y} سنة`
}

export const fileSize = (n) => !n ? '' : n < 1024 * 1024 ? `${Math.round(n / 1024)} ك.ب` : `${(n / 1024 / 1024).toFixed(1)} م.ب`

// للبحث: توحيد الحروف العربية
export const normalize = (s) => String(s || '').toLowerCase()
  .replace(/[أإآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ً-ْ]/g, '').trim()

export const PRIORITY = {
  normal: { label: 'عادية', cls: 'p-normal' },
  urgent: { label: 'عاجلة', cls: 'p-urgent' },
  very_urgent: { label: 'عاجلة جداً', cls: 'p-very' },
}

export const SESSION_TYPES = {
  husband: 'استماع للزوج',
  wife: 'استماع للزوجة',
  joint: 'جلسة مشتركة',
  families: 'مع الأهل',
  call: 'مكالمة تليفون',
  visit: 'زيارة منزلية',
  other: 'أخرى',
}
export const SESSION_STATUS = { planned: 'مُحدّدة', done: 'تمّت', cancelled: 'اتلغت' }

export const priestName = (p) => p ? `${p.title ? p.title + ' ' : ''}${p.full_name}` : 'أب'

// وضع الخصوصية: الأسماء بتظهر حروف أولى بس (لو الشاشة قدام حد)
let PRIVATE = false
export const setPrivacyMode = (v) => { PRIVATE = !!v }
export const initials = (name) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0) + '.').join(' ')

// الاسم الكامل دايماً (للطباعة وجوه الملف)
export function caseLabelFull(c) {
  const h = c.case_parties?.find((p) => p.side === 'husband')?.full_name
  const w = c.case_parties?.find((p) => p.side === 'wife')?.full_name
  if (h || w) return [h, w].filter(Boolean).join(' و ')
  return c.title || `ملف رقم ${c.case_no}`
}

export function caseLabel(c) {
  if (!PRIVATE) return caseLabelFull(c)
  const h = c.case_parties?.find((p) => p.side === 'husband')?.full_name
  const w = c.case_parties?.find((p) => p.side === 'wife')?.full_name
  if (h || w) return `ملف #${c.case_no} — ${[h, w].filter(Boolean).map(initials).join(' و ')}`
  return `ملف رقم ${c.case_no}`
}
export const isPrivate = () => PRIVATE
