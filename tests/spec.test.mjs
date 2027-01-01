// Every schema compiles, every example follows its specification, and every signed vector verifies offline.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { runSuite } from '../conformance/run-conformance.mjs'

const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'))
const ajv = new Ajv2020({ strict: true, strictRequired: false, strictTypes: false, allErrors: true })
addFormats(ajv)
ajv.addSchema(json('spec/oedtp/v0.1/schemas/oedtp-capability.schema.json'))
const check = (schema, value) => { const ok = ajv.compile(schema); return ok(value) ? null : ajv.errorsText(ok.errors) }
const without = (o, k) => { const { [k]: _, ...rest } = o; return rest }

const sha = (...b) => createHash('sha256').update(Buffer.concat(b.map((x) => Buffer.from(x)))).digest()
const root = (hs) => { if (hs.length === 1) return hs[0]; let k = 1; while (k * 2 < hs.length) k *= 2; return sha([1], root(hs.slice(0, k)), root(hs.slice(k))) }
const oenRoot = ({ request, status, type, hash, ts }) => root(['oen.v=1', `req=${request}`, `status=${status}`, `type=${type}`, `body=${hash}`, `ts=${ts}`].map((l) => sha([0], l))).toString('hex')
const keys = json('spec/receipts/v0.1/vectors/jwks.json').keys
const signed = (kid, data, sig) => { const k = keys.find((x) => x.kid === kid); return !!k && verify(null, Buffer.from(data), createPublicKey({ key: { kty: k.kty, crv: k.crv, x: k.x }, format: 'jwk' }), Buffer.from(sig, 'base64url')) }

test('open-edge.json: the example is valid, and a document without a domain is not', () => {
  const schema = json('spec/oedtp/v0.1/schemas/oedtp-identity.schema.json'), doc = json('examples/open-edge.json')
  assert.equal(check(schema, doc), null)
  assert.notEqual(check(schema, without(doc, 'domain')), null)
})

test('oen-receipt/1: an independent implementation of the specification agrees with every vector', () => {
  for (const c of json('spec/receipts/v0.1/vectors/header-receipts.json').cases) {
    const h = c.headers, hash = sha(Buffer.from(c.body_base64, 'base64')).toString('hex')
    const r = oenRoot({ request: `${c.request.method} ${c.request.path}`, status: c.status, type: c.content_type, hash, ts: h['X-OEN-Timestamp'] })
    const got = { hash_ok: hash === h['X-OEN-Receipt-Hash'], root_ok: r === h['X-OEN-Merkle-Root'] }
    got.signature_ok = got.root_ok && signed(h['X-OEN-Key-Id'], `oen-receipt/1:${r}`, h['X-OEN-Signature'])
    got.valid = got.hash_ok && got.root_ok && got.signature_ok
    assert.deepEqual(got, c.expect, c.name)
  }
})

test('oen-receipt/1: the conformance suite passes', () => {
  assert.deepEqual(runSuite().filter((r) => !r.ok), [])
})

test('oen-vlei-principal/1: the example is valid, its LEI passes MOD 97-10, and broken objects are refused', () => {
  const schema = json('spec/principal/v1/principal.schema.json'), p = json('spec/principal/v1/examples/principal.json')
  assert.equal(check(schema, p), null)
  const mod97 = (lei) => [...[...lei].map((c) => (c >= 'A' ? String(c.charCodeAt(0) - 55) : c)).join('')].reduce((r, d) => (r * 10 + Number(d)) % 97, 0)
  assert.equal(mod97(p.lei), 1)
  assert.notEqual(mod97(p.lei.replace('EXAMPLE', 'EXAMPLF')), 1)
  const m = p.mandate_scope
  assert.ok(Date.parse(m.valid_until) - Date.parse(m.valid_from) <= 90 * 86_400_000)
  for (const bad of [without(p, 'lei'), { ...p, acdc: {} }, { ...p, credential_said: 'short' }, { ...p, mandate_scope: { ...m, allowed_routes: [] } }, { ...p, mandate_scope: { ...m, revocation_endpoint: 'http://example.org/' } }]) assert.notEqual(check(schema, bad), null)
})

test('name.oen: the captured answer follows the schemas, and its credential verifies offline as section 4 says', () => {
  const answer = json('spec/names/v1/examples/demo.resolve.json'), cred = json('spec/names/v1/examples/demo.credential.json')
  assert.equal(check(json('spec/names/v1/name-record.schema.json'), answer), null)
  assert.equal(check(json('spec/names/v1/name-credential.schema.json'), cred), null)
  assert.deepEqual(answer.credential, cred)
  const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}` : JSON.stringify(v))
  const r = cred.receipt, hash = sha(canonical(cred.statement)).toString('hex')
  assert.equal(hash, r.receipt_hash)
  assert.equal(oenRoot({ request: r.request, status: r.status, type: r.content_type, hash, ts: r.timestamp }), r.merkle_root)
  const [head, body, sig] = r.token.split('.'), part = (s) => JSON.parse(Buffer.from(s, 'base64url'))
  assert.equal(part(head).alg, 'EdDSA')
  assert.ok(signed(part(head).kid, `${head}.${body}`, sig))
  const claims = part(body)
  assert.deepEqual([claims.kind, claims.name, claims.oen_receipt_hash, claims.oen_merkle_root], ['oen_name', cred.statement.name, r.receipt_hash, r.merkle_root])
  assert.notEqual(sha(canonical({ ...cred.statement, name: 'other.oen' })).toString('hex'), r.receipt_hash)
})
