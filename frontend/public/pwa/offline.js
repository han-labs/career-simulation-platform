const retry = document.getElementById('offline-retry')
retry.addEventListener('click', () => window.location.reload())

try {
  const language = localStorage.getItem('careersim_ui_language_v1') ?? navigator.language
  if (language.toLowerCase().startsWith('vi')) {
    document.documentElement.lang = 'vi'
    document.title = 'Mất kết nối | JobVibe'
    document.getElementById('offline-heading').textContent = 'Mất kết nối'
    document.getElementById('offline-message').textContent = 'Kết nối mạng để mở trang này trên JobVibe, rồi thử lại.'
    retry.textContent = 'Thử lại'
  }
} catch {
  // Keep the English fallback usable when the browser blocks storage.
}
