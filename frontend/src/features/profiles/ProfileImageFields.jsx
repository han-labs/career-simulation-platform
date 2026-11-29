import { useI18n } from '../../shared/i18n/useI18n.js'

export default function ProfileImageFields({ images, setImages, fields }) {
  const { t } = useI18n()
  return <div className="profile-form-grid">
    {fields.map(({ key, label, saved }) => <div key={key} className="profile-image-field">
      <label className="cs-field">{t(label)}<input type="file" accept="image/png,image/jpeg"
        onChange={e => setImages(current => ({ ...current, [key]: e.target.files[0] || undefined }))} /></label>
      {saved && <label className="profile-check"><input type="checkbox" checked={images[key] === null}
        onChange={e => setImages(current => ({ ...current, [key]: e.target.checked ? null : undefined }))} />
        {t('Remove current image')}</label>}
    </div>)}
  </div>
}
