import { getGeminiKey } from './prefs'

const ROOT = import.meta.env.VITE_API_URL || ''

function headers(json = true) {
  const key = getGeminiKey()
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(key ? { 'X-Gemini-Key': key } : {}),
  }
}

async function parseError(response) {
  try {
    const data = await response.json()
    if (typeof data.detail === 'string') return data.detail
  } catch {
    /* response was not JSON */
  }
  return 'The planning service rejected the request.'
}

async function post(path, body) {
  let response
  try {
    response = await fetch(`${ROOT}${path}`, {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('The planning service is not running. Start the backend on port 8000 and try again.')
  }
  if (!response.ok) throw new Error(await parseError(response))
  return response.json()
}

export function analyzeMessages(messages, callOffset = 0) {
  return post('/api/analyze', { messages, call_offset: callOffset })
}

export function updateMessages(messages, plan, callOffset = 0) {
  return post('/api/update', { messages, plan, call_offset: callOffset })
}

export function askPlan(question, plan, callOffset = 0) {
  return post('/api/chat', { question, plan, call_offset: callOffset })
}

export async function downloadReport(path, plan, filename) {
  let response
  try {
    response = await fetch(`${ROOT}${path}`, {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify({ plan }),
    })
  } catch {
    throw new Error('The planning service is not running, so the PDF could not be built.')
  }
  if (!response.ok) throw new Error(await parseError(response))
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function downloadText(filename, contents, type = 'text/plain') {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function tracesToText(traces = []) {
  const blocks = traces.map(
    (trace) =>
      `Call #${trace.call}\n\nModel:\n${trace.model}\n\nArea:\n${trace.area}\n\nInput:\n${trace.input}\n\nOutput:\n${trace.output}\n\nInput Tokens:\n${trace.input_tokens}\n\nOutput Tokens:\n${trace.output_tokens}\n\nTotal Tokens:\n${trace.total_tokens}`,
  )
  const total = traces.reduce((sum, trace) => sum + Number(trace.total_tokens || 0), 0)
  return `${blocks.join('\n\n----------\n\n')}\n\nTotal Tokens Used\n${total}\n`
}
