const KEY = 'nexarelief-prefs'

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

export function savePrefs(partial) {
  const next = { ...loadPrefs(), ...partial }
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

export function getGeminiKey() {
  return loadPrefs().geminiKey || ''
}
