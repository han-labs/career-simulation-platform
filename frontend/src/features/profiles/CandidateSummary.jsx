import { FolderOpen, GraduationCap, Sparkles, UserRound } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'

export default function CandidateSummary({ about, education, skills, projects, signedIn, beforeSkills = null, afterSkills = null, afterProjects = null }) {
  const { t } = useI18n()
  const study = [education.educationLevel, education.major].filter(Boolean).join(' · ')
  const school = education.schoolName || study
  return (
    <div className="profile-summary-grid">
      <div className="profile-stack">
        <section className="profile-panel profile-panel--accent-blue">
          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true"><UserRound size={17} /></span>
            <h2>{t('About me')}</h2>
          </div>
          <p className="profile-copy">{about || t('No introduction yet.')}</p>
        </section>

        <section className="profile-panel profile-panel--accent-teal">
          <div className="profile-section-head">
            <span className="profile-section-icon profile-section-icon--teal" aria-hidden="true"><GraduationCap size={17} /></span>
            <h2>{t('Education')}</h2>
          </div>
          {school || education.graduationYear ? (
            <div className="profile-detail-row">
              <div>
                {school && <strong>{school}</strong>}
                {study && school !== study && <p>{study}</p>}
                {education.graduationYear && <p className="profile-muted">{t('Graduation year')} · {education.graduationYear}</p>}
              </div>
            </div>
          ) : (
            <p className="profile-muted">{t('No education details yet.')}</p>
          )}
        </section>

        {(projects.length > 0 || signedIn) && (
          <section className="profile-panel profile-panel--accent-indigo">
            <div className="profile-section-head">
              <span className="profile-section-icon profile-section-icon--indigo" aria-hidden="true"><FolderOpen size={17} /></span>
              <h2>{t('Projects')}</h2>
            </div>
            {projects.length ? (
              projects.map((project, i) => (
                <article key={i} className="profile-project profile-detail-row">
                  <span className="profile-symbol"><FolderOpen aria-hidden="true" /></span>
                  <div>
                    <h3>{project.title}</h3>
                    <p className="profile-copy">{project.description}</p>
                  </div>
                </article>
              ))
            ) : (
              <p className="profile-muted">{t('No projects added yet.')}</p>
            )}
          </section>
        )}
        {afterProjects}
      </div>

      {(beforeSkills || skills.length > 0 || signedIn || afterSkills) && (
        <div className="profile-stack">
          {beforeSkills}
          {(skills.length > 0 || signedIn) && (
            <section className={beforeSkills ? 'profile-panel' : 'profile-panel profile-panel--accent-blue'}>
              <div className="profile-section-head">
                <span className="profile-section-icon" aria-hidden="true"><Sparkles size={17} /></span>
                <h2>{t('Skills')}</h2>
              </div>
              {skills.length ? (
                <ul className="profile-tags">
                  {skills.map(skill => <li key={skill}>{skill}</li>)}
                </ul>
              ) : (
                <p className="profile-muted">{t('No skills added yet.')}</p>
              )}
            </section>
          )}
          {afterSkills}
        </div>
      )}
    </div>
  )
}
