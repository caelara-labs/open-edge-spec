#!/usr/bin/env node
// Conformance runner for oen-receipt/1. Built-in modules only, no dependencies, and it never opens a connection.
//   node conformance/run-conformance.mjs                            every frozen vector, against the key set beside them
//   node conformance/run-conformance.mjs <receipt.json> <jwks.json> one receipt of your own, in the same layout
// Exit code: 0 all as expected, 1 not, 2 a file could not be read.
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'

// A missing vector is a failure, so the list is fixed here and not read from the folder.
export const VECTORS = ['valid-allow', 'valid-deny', 'fail-tampered-payload', 'fail-bad-signature', 'fail-unknown-kid', 'fail-expired-or-malformed']
export const loadSuite = (name) => JSON.parse(readFileSync(new URL(`./oen-receipt-v1/${name}.json`, import.meta.url), 'utf8'))

const sha = (...parts) => createHash('sha256').update(Buffer.concat(parts.map((p) => Buffer.from(p)))).digest()
const text = (v) => typeof v === 'string' && v.length > 0
// True only for the one correct spelling of `size` bytes: no padding, no stray bits, no other alphabet.
const exact = (v, encoding, size) => { if (!text(v)) return false; const b = Buffer.from(v, encoding); return (size === undefined || b.length === size) && b.toString(encoding) === v }

// RFC 6962: leaf = H(0x00 || data), node = H(0x01 || left || right), split at the largest power of two below n.
function merkleRoot(leaves) {
  const node = (h) => { if (h.length === 1) return h[0]; let k = 1; while (k * 2 < h.length) k *= 2; return sha([1], node(h.slice(0, k)), node(h.slice(k))) }
  return node(leaves.map((l) => sha([0], l))).toString('hex')
}

/** Checks one receipt. Never throws: anything it cannot read is refused. The verdict is reported only for a valid receipt. */
export function check(receipt, jwks) {
  const out = { valid: false, error: 'malformed', hash_ok: false, root_ok: false, signature_ok: false, sha256: null, merkle_root: null, verdict: null }
  try {
    const { request, status, content_type: type, body_base64, headers } = receipt
    const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
    const claimed = h['x-oen-receipt-hash'], root = h['x-oen-merkle-root'], ts = h['x-oen-timestamp'], sig = h['x-oen-signature'], kid = h['x-oen-key-id']
    const wellFormed = text(request.method) && text(request.path) && Number.isInteger(status) && text(type) && (body_base64 === '' || exact(body_base64, 'base64'))
      && exact(claimed, 'hex', 32) && exact(root, 'hex', 32) && exact(sig, 'base64url', 64) && text(kid)
      && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(ts) && !Number.isNaN(Date.parse(ts))
    if (!wellFormed) return out

    const body = Buffer.from(body_base64, 'base64')
    out.sha256 = sha(body).toString('hex')
    out.hash_ok = out.sha256 === claimed
    out.merkle_root = merkleRoot(['oen.v=1', `req=${request.method.toUpperCase()} ${request.path}`, `status=${status}`, `type=${type}`, `body=${out.sha256}`, `ts=${ts}`])
    out.root_ok = out.merkle_root === root
    if (!out.hash_ok || !out.root_ok) { out.error = out.hash_ok ? 'root_mismatch' : 'hash_mismatch'; return out }

    const jwk = jwks.keys.find((k) => k.kid === kid && k.kty === 'OKP' && k.crv === 'Ed25519')
    if (!jwk) { out.error = 'unknown_key'; return out }
    const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: jwk.x }, format: 'jwk' })
    out.signature_ok = verify(null, Buffer.from(`oen-receipt/1:${root}`), key, Buffer.from(sig, 'base64url'))
    if (!out.signature_ok) { out.error = 'bad_signature'; return out }

    out.valid = true
    out.error = null
    try { out.verdict = JSON.parse(body.toString('utf8'))?.verdict ?? null } catch { /* the body is not JSON: it has no verdict */ }
    return out
  } catch { return { ...out, valid: false, signature_ok: false, error: 'malformed' } }
}

/** Runs the frozen suite. ok: the result equals everything the vector lists under "expect". */
export function runSuite() {
  const jwks = loadSuite('jwks')
  return VECTORS.map((name) => {
    const { receipt, expect } = loadSuite(name), got = check(receipt, jwks)
    const wrong = Object.keys(expect).filter((k) => got[k] !== expect[k])
    return { name, got, expect, wrong, ok: wrong.length === 0 && typeof expect.valid === 'boolean' }
  })
}

const show = (r) => [r.valid ? 'valid' : 'refused', r.verdict ?? '-', r.error ?? '-']
if (process.argv[1]?.endsWith('run-conformance.mjs')) {
  const [own, keys] = process.argv.slice(2)
  try {
    if (own) {
      if (!keys) throw new Error('give a receipt file and a key set file')
      const file = JSON.parse(readFileSync(own, 'utf8')), r = check(file.receipt ?? file, JSON.parse(readFileSync(keys, 'utf8')))
      console.log(JSON.stringify(r, null, 2))
      process.exitCode = r.valid ? 0 : 1
    } else {
      const line = (...c) => console.log(c.map((v, i) => String(v).padEnd([6, 27, 9, 9, 15][i])).join('').trimEnd())
      const all = runSuite()
      line('', 'vector', 'result', 'verdict', 'reason')
      for (const r of all) { line(r.ok ? 'PASS' : 'FAIL', r.name, ...show(r.got)); if (!r.ok) console.log(`      differs from "expect" in: ${r.wrong.join(', ')}`) }
      const passed = all.filter((r) => r.ok).length
      console.log(`\noen-receipt/1 conformance: ${passed} of ${all.length} passed`)
      process.exitCode = passed === all.length ? 0 : 1
    }
  } catch (e) { console.error(e.message); process.exitCode = 2 }
}
