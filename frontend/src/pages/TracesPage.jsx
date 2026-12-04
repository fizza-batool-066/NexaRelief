import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Cpu, FileJson, FileText } from 'lucide-react'
import { pageTransition } from '../animations/variants'
import { Button, Glass } from '../components/ui'
import { usePlan } from '../context/PlanContext'
import { downloadText, tracesToText } from '../services/api'
import { num } from '../services/format'

export default function TracesPage() {
  const { operation } = usePlan()
  const traces = operation?.traces || []
  const totalTokens = traces.reduce((sum, item) => sum + Number(item.total_tokens || 0), 0)
  const totalInput = traces.reduce((sum, item) => sum + Number(item.input_tokens || 0), 0)
  const totalOutput = traces.reduce((sum, item) => sum + Number(item.output_tokens || 0), 0)

  return (
    <motion.div {...pageTransition} className="space-y-5">
      <Glass className="flex flex-wrap items-center justify-between gap-4 border-[#C8E6C9]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2E7D32]">AI Observability &amp; Telemetry</p>
          <h1 className="mt-1 text-2xl font-bold text-[#374151]">AI Extraction &amp; Reasoning Traces</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Every AI and extraction call is logged with call number, model, area tag, input, output, and token counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            disabled={!traces.length}
            onClick={() =>
              downloadText(
                'nexarelief-trace.json',
                JSON.stringify({ operation: operation?.plan?.meta, traces, total_tokens: totalTokens }, null, 2),
                'application/json',
              )
            }
          >
            <FileJson className="h-4 w-4 text-[#2E7D32]" />
            Download Trace JSON
          </Button>
          <Button
            variant="outline"
            disabled={!traces.length}
            onClick={() => downloadText('nexarelief-trace.txt', tracesToText(traces))}
          >
            <FileText className="h-4 w-4 text-[#556B2F]" />
            Download Trace TXT
          </Button>
        </div>
      </Glass>

      {!traces.length ? (
        <Glass className="py-10 text-center">
          <p className="text-sm text-[#6B7280]">No AI trace logs recorded for the active operation yet.</p>
          <Link to="/assistant" className="mt-4 inline-block">
            <Button>Go to AI Assistant</Button>
          </Link>
        </Glass>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Glass>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B7280]">Total Calls</p>
              <p className="mt-2 text-2xl font-bold text-[#374151]">{num(traces.length)}</p>
            </Glass>
            <Glass>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B7280]">Input Tokens</p>
              <p className="mt-2 text-2xl font-bold text-[#374151]">{num(totalInput)}</p>
            </Glass>
            <Glass>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6B7280]">Output Tokens</p>
              <p className="mt-2 text-2xl font-bold text-[#374151]">{num(totalOutput)}</p>
            </Glass>
            <Glass className="border-[#A5D6A7] bg-[#E8F5E9]/45">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2E7D32]">Total Tokens Used</p>
              <p className="mt-2 text-2xl font-bold text-[#2E7D32]">{num(totalTokens)}</p>
            </Glass>
          </div>

          <div className="space-y-3">
            {traces.map((trace) => (
              <Glass key={`${trace.call}-${trace.area}`} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#2E7D32] px-2.5 py-1 font-mono text-xs font-semibold text-white">
                      Call #{trace.call}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-[#374151]">
                      <Cpu className="h-3.5 w-3.5 text-[#2E7D32]" />
                      {trace.model}
                    </span>
                    <span className="rounded-lg bg-[#E8F5E9] px-2.5 py-1 text-xs font-semibold text-[#2E7D32]">
                      Area: {trace.area}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#6B7280]">
                    <span>Input: {num(trace.input_tokens)}</span>
                    <span>Output: {num(trace.output_tokens)}</span>
                    <span className="font-bold text-[#374151]">Total: {num(trace.total_tokens)} tokens</span>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B7280]">Input</p>
                    <p className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-5 text-[#374151]">
                      {trace.input}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-[#C8E6C9] bg-[#E8F5E9]/45 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2E7D32]">Output</p>
                    <p className="mt-1.5 max-h-60 overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs leading-5 text-[#374151]">
                      {trace.output}
                    </p>
                  </div>
                </div>
              </Glass>
            ))}
          </div>

          <Glass className="flex flex-wrap items-center justify-between gap-3 border-[#A5D6A7] bg-[#E8F5E9]/50">
            <span className="text-sm font-semibold text-[#374151]">Total Tokens Used across {traces.length} calls</span>
            <span className="font-mono text-xl font-bold text-[#2E7D32]">{num(totalTokens)}</span>
          </Glass>
        </>
      )}
    </motion.div>
  )
}
