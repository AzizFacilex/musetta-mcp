#!/usr/bin/env node
// musetta-mcp: a stdio bridge to Musetta Studio's MCP endpoint, for AI apps that only start local commands
// (Claude Desktop, some local LLM hosts). Ships inside Musetta Studio; published here so any MCP client can run it.
//
//   MUSETTA_MCP_KEY=mst_...  MUSETTA_DATA_DIR=<the studio's data folder>  node musetta-mcp.mjs
//
// Where the studio is: MUSETTA_MCP_URL when set, else <MUSETTA_DATA_DIR>/mcp-endpoint.json, which the studio rewrites
// every time it starts (the desktop app picks its port at launch), re-read on every connection attempt.
//
// One JSON-RPC message per stdin line goes to the studio as a POST; every message the studio answers (JSON or an
// SSE stream) comes back as one stdout line. Server-initiated messages (tool list changes, approval questions) arrive
// on the session's GET stream. No dependencies: Node 18+ only. Nothing but protocol goes to stdout; logs go to stderr.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

function endpoint() {
  if (process.env.MUSETTA_MCP_URL) return process.env.MUSETTA_MCP_URL
  if (process.env.MUSETTA_DATA_DIR) {
    try {
      const { url } = JSON.parse(readFileSync(join(process.env.MUSETTA_DATA_DIR, 'mcp-endpoint.json'), 'utf8'))
      if (typeof url === 'string' && /^http:\/\/127\.0\.0\.1:\d+\/api\/mcp$/.test(url)) return url
    } catch { /* the studio has not started yet */ }
  }
  return 'http://127.0.0.1:3000/api/mcp'
}
let url = endpoint()
const key = process.env.MUSETTA_MCP_KEY || ''
if (!key.startsWith('mst_')) {
  process.stderr.write('musetta-mcp: set MUSETTA_MCP_KEY to the key from Musetta, Account, AI apps.\n')
  process.exit(2)
}

let session = null
let listening = false
const out = message => process.stdout.write(JSON.stringify(message) + '\n')
const log = text => process.stderr.write(`musetta-mcp: ${text}\n`)

function headers(extra = {}) {
  return {
    authorization: `Bearer ${key}`,
    accept: 'application/json, text/event-stream',
    ...(session ? { 'mcp-session-id': session } : {}),
    ...extra,
  }
}

/** Reads an SSE body and emits each `data:` JSON message. */
async function pumpSse(body) {
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true })
    let cut
    while ((cut = buffer.indexOf('\n\n')) !== -1) {
      const event = buffer.slice(0, cut)
      buffer = buffer.slice(cut + 2)
      const data = event.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n')
      if (data) { try { out(JSON.parse(data)) } catch { /* a keep-alive or a partial */ } }
    }
  }
}

/** The session's server-to-client stream: list changes and the studio's own questions arrive here. */
async function listen() {
  if (listening || !session) return
  listening = true
  while (session) {
    try {
      const res = await fetch(url, { method: 'GET', headers: headers() })
      if (!res.ok || !res.body) break
      await pumpSse(res.body)
    } catch { /* the studio restarted; try again shortly */ }
    await new Promise(r => setTimeout(r, 1500))
  }
  listening = false
}

async function send(message) {
  let res
  if (!session) url = endpoint()
  try {
    res = await fetch(url, { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify(message) })
  } catch {
    if (message.id !== undefined) out({ jsonrpc: '2.0', id: message.id, error: { code: -32000, message: 'Musetta Studio is not running. Open it, then try again.' } })
    return
  }
  const id = res.headers.get('mcp-session-id')
  if (id && id !== session) { session = id; void listen() }
  if (res.status === 202) return
  const type = res.headers.get('content-type') || ''
  if (type.includes('text/event-stream') && res.body) { await pumpSse(res.body); return }
  const text = await res.text()
  if (!text) return
  try {
    const body = JSON.parse(text)
    // A studio refusal with no id (a bad key, a lost session) answers the request that caused it.
    if (body && body.id === null && message.id !== undefined) body.id = message.id
    out(body)
  } catch {
    if (message.id !== undefined) out({ jsonrpc: '2.0', id: message.id, error: { code: -32000, message: `Musetta answered ${res.status}.` } })
  }
  if (res.status === 404 && session) { log('session expired; reconnect the app'); session = null }
}

// Until the session exists, messages wait their turn (the initialize must land first). After that they go at once:
// a tool call waiting on the user's approval must not hold back the POST that carries the answer.
let chain = Promise.resolve()
createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return
  let message
  try { message = JSON.parse(line) } catch { log('ignored a line that is not JSON'); return }
  if (session) { chain = Promise.all([chain, send(message)]); return }
  chain = chain.then(() => send(message))
}).on('close', () => {
  chain.then(async () => {
    if (session) await fetch(url, { method: 'DELETE', headers: headers() }).catch(() => undefined)
    process.exit(0)
  })
})
