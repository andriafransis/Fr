// قفل التطبيق على الجهاز: رقم سري (PIN) + بصمة/وش اختياري.
// ده قفل محلي فوق تسجيل الدخول، عشان لو حد مسك الموبايل مايشوفش الملفات.
const KEY = (uid) => `majlis-lock:${uid}`
const enc = new TextEncoder()
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function hash(pin, salt) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(`${salt}:${pin}`))
  return b64(d)
}

export function getLock(uid) {
  try { return JSON.parse(localStorage.getItem(KEY(uid)) || 'null') } catch { return null }
}
function saveLock(uid, v) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(v)) } catch { /* */ }
}
export function clearLock(uid) {
  try { localStorage.removeItem(KEY(uid)) } catch { /* */ }
}

export const hasPin = (uid) => !!getLock(uid)?.pin

export async function setPin(uid, pin) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)))
  const cur = getLock(uid) || {}
  saveLock(uid, { ...cur, salt, pin: await hash(pin, salt), fails: 0 })
}

export async function verifyPin(uid, pin) {
  const l = getLock(uid)
  if (!l?.pin) return { ok: true }
  const good = (await hash(pin, l.salt)) === l.pin
  const fails = good ? 0 : (l.fails || 0) + 1
  saveLock(uid, { ...l, fails })
  return { ok: good, fails }
}

export const biometricSupported = () =>
  !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext)

export async function enableBiometric(uid, name) {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'منظومة المجلس' },
      user: { id: enc.encode(uid).slice(0, 64), name: name || uid, displayName: name || uid },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
    },
  })
  const cur = getLock(uid) || {}
  saveLock(uid, { ...cur, bio: b64(cred.rawId) })
}

export function disableBiometric(uid) {
  const cur = getLock(uid) || {}
  delete cur.bio
  saveLock(uid, cur)
}

export async function unlockBiometric(uid) {
  const l = getLock(uid)
  if (!l?.bio) return false
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(l.bio) }],
        userVerification: 'required',
        timeout: 60000,
      },
    })
    saveLock(uid, { ...l, fails: 0 })
    return true
  } catch {
    return false
  }
}
