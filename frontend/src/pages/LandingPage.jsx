import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Cpu, FileCheck2, History, Layers, ShieldAlert, Sparkles } from 'lucide-react'
import StoryAnimation from '../animations/StoryAnimation'
import { fadeUp, pageTransition } from '../animations/variants'
import { TEST_CASES } from '../components/ChatPanel'
import { Button, Glass, Logo } from '../components/ui'
import { usePlan } from '../context/PlanContext'

const PILLARS = [
  {
    icon: Cpu,
    title: 'Gemini Strict JSON Extraction',
    body: 'Extracts families, rations, roads, medical needs, and volunteers in English & Roman Urdu — using null ("Information unavailable") instead of guessing.',
  },
  {
    icon: ShieldAlert,
    title: 'Conflict & Rule Guardrails',
    body: 'Detects conflicting reports (96 vs 112 families), rejects unsafe 10,000kg truck claims, and isolates food, medical, and shelter budgets.',
  },
  {
    icon: Layers,
    title: 'Incremental Live Updates',
    body: 'When ration price shifts from 260 to 280/kg, only Food and Budget recalculate while Shelter, Transport, Medical, and Volunteers remain intact.',
  },
  {
    icon: FileCheck2,
    title: 'Validated Plans & PDF Exports',
    body: 'Every decision explains why it was made, logs AI token traces, persists locally in IndexedDB, and exports ReportLab PDF reports.',
  },
]

export default function LandingPage() {
  const navigate = useNavigate()
  const { analyze, busy } = usePlan()

  async function handleRunValidCase() {
    navigate('/assistant')
    await analyze(TEST_CASES[0].text)
  }

  return (
    <motion.div {...pageTransition} className="space-y-12 pb-6">
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2.5 rounded-full border border-[#C8E6C9] bg-[#E8F5E9] px-3.5 py-1.5 text-xs font-semibold text-[#2E7D32]"
          >
            <Logo className="h-5 w-5" />
            <span>Where AI turns crisis data into life-saving decisions.</span>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.45, delay: 0.06 }}
            className="space-y-4"
          >
            <h1 className="text-4xl font-bold tracking-tight text-[#374151] sm:text-6xl">
              Nexa<span className="text-[#2E7D32]">Relief</span>
            </h1>
            <p className="text-xl font-semibold text-[#556B2F] sm:text-2xl">
              AI Powered Flood Relief Planning Platform
            </p>
            <p className="max-w-xl text-base leading-7 text-[#6B7280]">
              Transform emergency messages into validated relief operations. Turn chaotic emails,
              WhatsApp updates, and field alerts into a verified 5-day operation covering Shelter,
              Food, Transport, Medical, Budget, and Volunteer Shifts.
            </p>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.45, delay: 0.14 }}
            className="flex flex-wrap items-center gap-3"
          >
            <Link to="/assistant">
              <Button className="px-5 py-3 text-base">
                Open AI Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Button variant="ghost" onClick={handleRunValidCase} disabled={busy} className="px-4 py-3 text-sm">
              <Sparkles className="h-4 w-4" />
              Run Valid Scenario
            </Button>
            <Link to="/history">
              <Button variant="outline" className="px-4 py-3 text-sm">
                <History className="h-4 w-4 text-[#2E7D32]" />
                Saved Runs
              </Button>
            </Link>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="initial"
            animate="animate"
            transition={{ duration: 0.45, delay: 0.22 }}
            className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3"
          >
            {[
              ['6 Relief Modules', 'Shelter · Food · Transport · Medical · Budget · Shifts'],
              ['Python Validated', 'Deterministic math & strict constraint checks'],
              ['Browser IndexedDB', 'Zero database server · Offline run history'],
            ].map(([title, sub]) => (
              <div key={title} className="rounded-2xl border border-[#C8E6C9] bg-white p-3.5 shadow-card">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#2E7D32]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{title}</span>
                </div>
                <p className="mt-1 text-xs leading-4 text-[#6B7280]">{sub}</p>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
        >
          <StoryAnimation />
        </motion.div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">Humanitarian Architecture</p>
            <h2 className="mt-1 text-2xl font-bold text-[#374151]">Designed for reliable emergency coordination</h2>
          </div>
          <p className="text-xs font-medium text-[#6B7280]">
            messages.txt → Reader → Gemini Extraction → Validation → Rule Engine → Dashboard
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <Glass key={title} className="transition hover:-translate-y-0.5 hover:border-[#2E7D32]/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5E9] text-[#2E7D32]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#374151]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#6B7280]">{body}</p>
            </Glass>
          ))}
        </div>
      </section>
    </motion.div>
  )
}
