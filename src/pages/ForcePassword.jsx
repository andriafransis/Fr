import Icon from '../components/Icon'
import PasswordForm from '../components/PasswordForm'
import { priestName } from '../lib/format'

// أول دخول بعد ما السوبر أدمن عمل الحساب أو غيّر كلمة السر
export default function ForcePassword({ me, onDone, onLogout }) {
  return (
    <div className="lock">
      <div className="lock-card wide">
        <div className="lock-ic"><Icon name="key" size={28} /></div>
        <h2>اختار كلمة سر خاصة بيك</h2>
        <p className="muted small">{priestName(me)} — كلمة السر اللي معاك مؤقتة. غيّرها دلوقتي عشان محدش غيرك يعرفها.</p>
        <PasswordForm onDone={onDone} oldLabel="كلمة السر المؤقتة (اللي دخلت بيها)" submitLabel="حفظ ومتابعة" />
        <button className="link small" onClick={onLogout}>خروج</button>
      </div>
    </div>
  )
}
