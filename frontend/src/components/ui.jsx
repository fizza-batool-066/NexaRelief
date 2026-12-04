export function Logo({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#E8F5E9" />
      <path d="M18 5.8 29 11v8.8c0 6.3-4.5 9.9-11 12.4C11.5 29.7 7 26.1 7 19.8V11l11-5.2Z" fill="#2E7D32" />
      <path d="M11.2 19.2h3.8l1.6-3.1 2.2 6.1 1.7-3H24.8" fill="none" stroke="white" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-[#2E7D32] text-white hover:bg-[#256628] shadow-soft disabled:bg-[#2E7D32]/40 disabled:shadow-none',
    olive: 'bg-[#556B2F] text-white hover:bg-[#465925] shadow-card disabled:opacity-40',
    ghost: 'border border-[#C8E6C9] bg-[#E8F5E9]/70 text-[#2E7D32] hover:bg-[#E8F5E9] disabled:opacity-40',
    outline: 'border border-gray-200 bg-white text-[#374151] hover:border-[#2E7D32]/40 hover:bg-[#E8F5E9]/40 disabled:opacity-40',
    subtle: 'bg-transparent text-[#6B7280] hover:bg-[#E8F5E9]/60 hover:text-[#2E7D32]',
  }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed ${styles[variant] || styles.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Glass({ children, className = '', noPadding = false }) {
  return (
    <section
      className={`card-surface min-w-0 rounded-2xl ${noPadding ? 'p-0' : 'p-4 sm:p-5'} ${className}`}
    >
      {children}
    </section>
  )
}

export function StatusPill({ ok, label }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        ok
          ? 'border border-[#A5D6A7] bg-[#E8F5E9] text-[#2E7D32]'
          : 'border border-red-200 bg-red-50 text-red-700'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-[#2E7D32]' : 'bg-red-600'}`} />
      {label}
    </span>
  )
}

export function Confidence({ value, sources }) {
  return (
    <p className="text-xs text-[#6B7280]">
      Confidence <span className="font-semibold text-[#2E7D32]">{Math.round(Number(value || 0) * 100)}%</span>
      {sources != null && <span> · {sources} source{sources === 1 ? '' : 's'}</span>}
    </p>
  )
}

export function SkeletonBlock({ className = '' }) {
  return <div className={`skeleton rounded-2xl ${className}`} />
}

export function UnavailableValue({ value, suffix = '' }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-sm font-normal italic text-[#6B7280]">Information unavailable</span>
  }
  return <>{value}{suffix}</>
}
