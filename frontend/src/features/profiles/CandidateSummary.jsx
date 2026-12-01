import { FolderOpen, GraduationCap } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'

export default function CandidateSummary({ about, education, skills, projects, signedIn }) {
  const { t } = useI18n()
  const study = [education.educationLevel, education.major].filter(Boolean).join(' · ')
  const school = education.schoolName || study
  return <div className="profile-summary-grid">
    <div className="profile-stack">
      <section className="profile-panel">
        <h2>{t('About me')}</h2>
        <p className="profile-copy">{about || t('No introduction yet.')}</p>
      </section>
      <section className="profile-panel">
        <h2>{t('Education')}</h2>
        {school || education.graduationYear ? <div className="profile-detail-row">
          <span className="profile-symbol"><GraduationCap aria-hidden="true" /></span>
          <div>{school && <strong>{school}</strong>}
            {study && school !== study && <p>{study}</p>}
            {education.graduationYear && <p className="profile-muted">{t('Graduation year')} · {education.graduationYear}</p>}
          </div>
        </div> : <p className="profile-muted">{t('No education details yet.')}</p>}
      </section>
      {(projects.length > 0 || signedIn) && <section className="profile-panel">
        <h2>{t('Projects')}</h2>
        {projects.length ? projects.map((project, i) => <article key={i} className="profile-project profile-detail-row">
          <span className="profile-symbol"><FolderOpen aria-hidden="true" /></span>
          <div><h3>{project.title}</h3><p className="profile-copy">{project.description}</p></div>
        </article>) : <p className="profile-muted">{t('No projects added yet.')}</p>}
      </section>}
    </div>
    {(skills.length > 0 || signedIn) && <section className="profile-panel">
      <h2>{t('Self-reported skills')}</h2>
      {skills.length ? <ul className="profile-tags">{skills.map(skill => <li key={skill}>{skill}</li>)}</ul> : <p className="profile-muted">{t('No skills added yet.')}</p>}
    </section>}
  </div>
}
