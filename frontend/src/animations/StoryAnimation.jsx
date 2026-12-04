import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Radio, Sparkles } from 'lucide-react'

const CARDS = [
  {
    title: 'District Office',
    channel: 'Official Email',
    badge: 'border-[#C8E6C9] bg-[#E8F5E9] text-[#2E7D32]',
    text: '96 families displaced in Mehrpur. Government School camp capacity 250.',
  },
  {
    title: 'Village Contact',
    channel: 'WhatsApp (Roman Urdu)',
    badge: 'border-[#D9E5C5] bg-[#F2F7E9] text-[#556B2F]',
    text: 'Bhai 112 families hain. Official list kam hai. Bachay aur auratein zyada hain.',
  },
  {
    title: 'Grain Supplier',
    channel: 'Supplier Quote',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    text: '3kg ration/person/day at Rs 260/kg. Supply capacity up to 2,000 kg/day.',
  },
  {
    title: 'Driver Alert',
    channel: 'Field Dispatch',
    badge: 'border-red-200 bg-red-50 text-red-700',
    text: 'Road after bridge closed. BHU accessible only by pickup.',
  },
]

export default function StoryAnimation() {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setPhase((current) => (current + 1) % 3), 3000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="relative flex min-h-[430px] flex-col justify-between overflow-hidden rounded-3xl border border-[#C8E6C9] bg-[#E8F5E9]/45 p-5 shadow-soft sm:p-6">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C8E6C9] bg-white px-3 py-1 text-xs font-medium text-[#374151] shadow-sm">
          <Radio className="h-3.5 w-3.5 text-[#2E7D32]" />
          <span>
            {phase === 2
              ? 'Validated 5-day relief plan generated'
              : phase === 1
                ? 'Gemini AI extracting & validating rules...'
                : 'Incoming crisis traffic'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => setPhase(step)}
              aria-label={`Animation stage ${step + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                phase === step ? 'w-6 bg-[#2E7D32]' : 'w-2 bg-[#2E7D32]/25 hover:bg-[#2E7D32]/50'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="relative z-10 my-5 flex flex-1 items-center justify-center">
        <AnimatePresence mode="wait">
          {phase < 2 ? (
            <motion.div
              key="cards-grid"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{
                opacity: 1,
                scale: phase === 1 ? 0.96 : 1,
              }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.35 }}
              className="grid w-full gap-3 sm:grid-cols-2"
            >
              {CARDS.map((card, index) => (
                <motion.article
                  key={card.title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{
                    opacity: 1,
                    y: phase === 1 ? 0 : [0, -4, 0],
                  }}
                  transition={
                    phase === 1
                      ? { duration: 0.3 }
                      : { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: index * 0.25 }
                  }
                  className="min-w-0 rounded-2xl border border-[#D1E7D5] bg-white p-3.5 shadow-card transition hover:border-[#2E7D32]/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${card.badge}`}>
                      {card.channel}
                    </span>
                    {phase === 1 && <ArrowRight className="h-3.5 w-3.5 text-[#2E7D32]" />}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[#374151]">{card.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#6B7280]">{card.text}</p>
                </motion.article>
              ))}
            </motion.div>
          ) : (
            <motion.article
              key="plan-card"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35 }}
              className="w-full max-w-md rounded-3xl border border-[#A5D6A7] bg-white p-6 shadow-soft"
            >
              <div className="flex items-center gap-2 text-[#2E7D32]">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.16em]">AI generated relief plan</span>
              </div>
              <h3 className="mt-2.5 text-2xl font-bold text-[#374151]">5-day operation validated</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#374151]">
                {[
                  '112 families selected (higher-count safety rule)',
                  '8,400 kg ration · Rs 2,184,000 calculated',
                  'Pickup assigned to BHU · Cold chain secured',
                  'Validation status: PLAN VALID ✓',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D32]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </motion.article>
          )}
        </AnimatePresence>
      </div>

      <div className="relative z-10 flex items-center justify-between border-t border-[#C8E6C9] pt-3 text-[11px] font-medium text-[#6B7280]">
        <span>Gemini Extraction → Conflict Resolver → Python Validator</span>
        <span className="text-[#2E7D32]">Humanitarian AI</span>
      </div>
    </div>
  )
}
