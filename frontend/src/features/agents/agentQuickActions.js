export const studentQuickActions = [
  { label: 'How to apply', prompt: 'I am new to JobVibe. What are the steps to apply from the beginning?' },
  { label: 'Explain a JD', prompt: 'Explain the responsibilities and requirements in this job description:' },
  { label: 'My applications', prompt: 'What is the recorded status of my recent applications?' },
  { label: 'Find an experience', prompt: 'Help me find a published career experience for this role:' },
  { label: 'Explore my results', prompt: 'Which direction could I explore first based on my assessment results?' },
]
export const quickActions = {
  admin: ['Summarize four types of evidence useful for career exploration.', 'Compare Cybersecurity Analyst and Backend Developer.', 'How many items are in the incident summary checklist in the source?', 'What could I try if I am unsure between Data Analyst and QA Automation?'],
  student: studentQuickActions.map(action => action.prompt),
}
