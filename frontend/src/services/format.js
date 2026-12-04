export function pkr(value) {
  if (value == null || Number.isNaN(Number(value))) return 'Information unavailable'
  return `Rs ${Math.round(Number(value)).toLocaleString('en-US')}`
}

export function num(value) {
  if (value == null || Number.isNaN(Number(value))) return 'Information unavailable'
  const amount = Number(value)
  return Number.isInteger(amount)
    ? amount.toLocaleString('en-US')
    : amount.toLocaleString('en-US', { maximumFractionDigits: 1 })
}

export function pct(value) {
  return `${Math.round(Number(value || 0) * 100)}%`
}

export function when(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function clip(text, limit = 360) {
  const clean = (text || '').trim()
  if (clean.length <= limit) return clean
  return `${clean.slice(0, limit).trim()}…`
}
