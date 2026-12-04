import { createContext, useContext, useEffect, useState } from 'react'
import { analyzeMessages, askPlan, updateMessages } from '../services/api'
import { deleteOperation, getOperation, listOperations, saveOperation } from '../services/db'
import { clip } from '../services/format'

const PlanContext = createContext(null)

const PLAN_STEPS = ['Reading messages...', 'Extracting facts...', 'Checking constraints...', 'Generating plan...']

function stamp() {
  return new Date().toISOString()
}

function message(role, content) {
  return { id: crypto.randomUUID(), role, content, at: stamp() }
}

export function PlanProvider({ children }) {
  const [operation, setOperation] = useState(null)
  const [history, setHistory] = useState([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [updatedModules, setUpdatedModules] = useState([])
  const [ready, setReady] = useState(false)

  async function refreshHistory() {
    const rows = await listOperations()
    setHistory(rows)
    return rows
  }

  useEffect(() => {
    refreshHistory()
      .catch(() => setHistory([]))
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    if (!busy) return undefined
    setProgress({ index: 0 })
    const timer = setInterval(() => {
      setProgress((current) => ({ index: Math.min((current?.index ?? 0) + 1, PLAN_STEPS.length - 1) }))
    }, 650)
    return () => clearInterval(timer)
  }, [busy])

  const progressSteps = PLAN_STEPS.map((label, index) => ({
    label,
    state: !progress ? 'wait' : index < progress.index ? 'done' : index === progress.index ? 'active' : 'wait',
  }))

  async function persist(next, modules = []) {
    await saveOperation(next)
    setOperation(next)
    setUpdatedModules(modules)
    await refreshHistory()
    return next
  }

  async function analyze(text) {
    const clean = text.trim()
    if (!clean) return
    setBusy(true)
    setError('')
    const user = message('user', clip(clean, 700))
    try {
      const data = await analyzeMessages(clean, 0)
      const next = {
        id: crypto.randomUUID(),
        createdAt: stamp(),
        updatedAt: stamp(),
        title: data.plan?.meta?.operation_name || 'Relief operation',
        messagesText: clean,
        plan: data.plan,
        traces: data.traces || [],
        mode: data.mode,
        chat: [user, message('assistant', data.plan?.briefing || 'Relief plan ready.')],
        updatedModules: [],
      }
      await persist(next, [])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function applyUpdate(text) {
    const clean = text.trim()
    if (!clean || !operation?.plan) return
    setBusy(true)
    setError('')
    const user = message('user', clip(clean, 700))
    try {
      const data = await updateMessages(clean, operation.plan, operation.traces?.length || 0)
      const modules = data.updated_modules || []
      const next = {
        ...operation,
        updatedAt: stamp(),
        messagesText: `${operation.messagesText}\n\n${clean}`,
        plan: data.plan,
        traces: [...(operation.traces || []), ...(data.traces || [])],
        mode: data.mode || operation.mode,
        chat: [...(operation.chat || []), user, message('assistant', data.update_note || 'Plan updated.')],
        updatedModules: modules,
      }
      await persist(next, modules)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function ask(question) {
    const clean = question.trim()
    if (!clean || !operation?.plan) return
    setBusy(true)
    setError('')
    const user = message('user', clean)
    try {
      const data = await askPlan(clean, operation.plan, operation.traces?.length || 0)
      const next = {
        ...operation,
        updatedAt: stamp(),
        traces: [...(operation.traces || []), data.trace].filter(Boolean),
        chat: [...(operation.chat || []), user, message('assistant', data.answer)],
      }
      await persist(next, operation.updatedModules || updatedModules)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function openOperation(id) {
    const row = await getOperation(id)
    if (!row) return
    setOperation(row)
    setUpdatedModules(row.updatedModules || [])
    setError('')
  }

  async function removeOperation(id) {
    await deleteOperation(id)
    const rows = await refreshHistory()
    if (operation?.id === id) {
      setOperation(rows[0] || null)
      setUpdatedModules(rows[0]?.updatedModules || [])
    }
  }

  const value = {
    operation,
    history,
    busy,
    ready,
    error,
    progressSteps: busy ? progressSteps : [],
    updatedModules,
    analyze,
    applyUpdate,
    ask,
    openOperation,
    removeOperation,
    clearError: () => setError(''),
  }

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>
}

export function usePlan() {
  const context = useContext(PlanContext)
  if (!context) throw new Error('usePlan must be used inside PlanProvider')
  return context
}
