export const studentQuickActions = [
  { label: 'Recommend IT jobs', prompt: 'Recommend open IT jobs suited to my skills and career direction right now.' },
  { label: 'Check my applications', prompt: 'What is the recorded status of my recent applications?' },
  { label: 'Analyze my profile', prompt: 'Analyze my profile, CVs, skills, and explore how well I fit open IT roles.' },
  { label: 'How to apply', prompt: 'I am new to JobVibe. What are the steps to apply from the beginning?' },
]
export const quickActions = {
  admin: [
    'Recommend open IT roles for a Backend or AI Intern.',
    'Explain how to apply with CV and Job Explore on JobVibe.',
    'What is the latest status of my job applications?',
    'Summarize the career quiz options available on JobVibe.',
  ],
  student: studentQuickActions.map(action => action.prompt),
}
