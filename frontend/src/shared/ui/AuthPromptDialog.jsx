import { LogIn } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../i18n/useI18n.js'
import Button from './Button.jsx'
import Dialog from './Dialog.jsx'
import './AuthPromptDialog.css'

const PENDING_SIMULATION_PATH = 'careersim_pending_simulation_path'

export default function AuthPromptDialog({
  open,
  title,
  description,
  returnToPath,
  onClose,
}) {
  const { t } = useI18n()
  const navigate = useNavigate()

  if (!open) return null

  function handleContinue() {
    if (typeof returnToPath === 'string' && /^\/simulations\/[^/?#]+$/.test(returnToPath)) {
      try {
        sessionStorage.setItem(PENDING_SIMULATION_PATH, returnToPath)
      } catch {
        /* Safe when tab storage is disabled. */
      }
    }
    onClose?.()
    navigate('/account')
  }

  return (
    <Dialog
      className="jv-auth-prompt"
      title={title || t('Sign in required')}
      description={description || t('Please sign in or create a free candidate account to continue.')}
      closeLabel={t('Close')}
      onRequestClose={() => onClose?.()}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={() => onClose?.()}>
            {t('Not now')}
          </Button>
          <Button type="button" variant="primary" icon={<LogIn size={16} />} onClick={handleContinue}>
            {t('Sign in / sign up')}
          </Button>
        </>
      }
    >
      <div className="jv-auth-prompt-note">
        <p>{t('Your saved jobs, followed companies, quiz history, and applications stay private to your account.')}</p>
      </div>
    </Dialog>
  )
}
