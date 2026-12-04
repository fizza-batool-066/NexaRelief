import { useEffect, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { Glass } from './ui'

export default function Replay({ steps = [], replayKey }) {
  const [cursor, setCursor] = useState(0)

  useEffect(() => {
    setCursor(0)
    if (!steps.length) return undefined
    const timer = setInterval(() => {
      setCursor((current) => (current >= steps.length ? current : current + 1))
    }, 500)
    return () => clearInterval(timer)
  }, [replayKey, steps.length])

  return (
    <Glass>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">AI Decision Replay</p>
      <ol className="mt-4 space-y-3">
        {steps.map((step, index) => {
          const state = index < cursor ? 'done' : index === cursor ? 'active' : 'wait'
          return (
            <li key={step.title} className="flex gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                  state === 'done'
                    ? 'border-[#A5D6A7] bg-[#E8F5E9] text-[#2E7D32]'
                    : state === 'active'
                      ? 'border-[#556B2F]/40 bg-[#F2F7E9] text-[#556B2F]'
                      : 'border-gray-200 bg-gray-50 text-[#6B7280]'
                }`}
              >
                {state === 'done' ? <Check className="h-3.5 w-3.5" /> : state === 'active' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : index + 1}
              </span>
              <div>
                <p className={`text-sm font-medium ${state === 'wait' ? 'text-[#6B7280]' : 'text-[#374151]'}`}>{step.title}</p>
                <p className="text-xs leading-5 text-[#6B7280]">{step.detail}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Glass>
  )
}
