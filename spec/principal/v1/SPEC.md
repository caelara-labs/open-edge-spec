# oen-vlei-principal/1: organizational principal assertion

Version 1 · Open Edge Network, by Caelara Labs (https://caelaralabs.com)

A principal assertion states which legal entity an agent acts for, and within which mandate. It is one optional field of an
Open Edge Network attestation. The network checks its structure and signs the result into an Ed25519 receipt that anyone can
verify offline.

The words MUST, MUST NOT and MAY are used as in RFC 2119.

## 1. What it is, and what it is not

It is an **assertion**, not a binding. The full credential (ACDC) is never sent, so its identifier (SAID) is checked for shape
only, never recomputed, and the KERI chain from the GLEIF root is not walked.

| A verified receipt proves offline | It does not prove |
|---|---|
| The Ed25519 signature is valid under the published key set | That the SAID belongs to a real vLEI credential |
| The LEI passes its ISO 17442 check digits | That the LEI is registered with GLEIF |
| The credential identifiers are well-formed | That the vLEI chain is unrevoked |
| The mandate is structurally valid | That the context label implies any industry compliance |

## 2. The principal object

JSON Schema: [`principal.schema.json`](principal.schema.json). Example: [`examples/principal.json`](examples/principal.json).

| Field | Required | Rule |
|---|---|---|
| `lei` | yes | ISO 17442 Legal Entity Identifier (section 3) |
| `legal_name` | yes | 1 to 200 characters |
| `qvi_issuer` | yes | KERI AID of the issuer: 44 characters, code `B`, `D` or `E` |
| `credential_said` | yes | SAID of the Legal Entity credential: 44 characters, code `E` |
| `agent_key_id` | yes | `kid` of the agent's key, 1 to 200 characters |
| `mandate_scope` | yes | What the agent may do (section 4) |
| `expires_at` | yes | RFC 3339 time with a zone at which the credential ends |
| `oor_person` | no | The person who holds the official role, 1 to 200 characters |
| `auth_credential_said` | no | SAID of the credential that scopes that person's authority |
| `context` | no | A label for the caller's own records (section 7) |

A request that carries `acdc` MUST be refused, because the full credential is not checked.

## 3. LEI check

An LEI is 20 characters: positions 1 to 18 are upper-case letters or digits and positions 19 and 20 are digits. Replace each
letter with a number (A = 10 to Z = 35) and read the result as one decimal number. The LEI is valid when that number is
congruent to 1 modulo 97 (ISO 7064 MOD 97-10).

## 4. Mandate

| Field | Rule |
|---|---|
| `max_spend_usdc` | A number, zero or more |
| `allowed_routes` | A non-empty list of paths. An entry matches exactly, by prefix when it ends in `*`, or always when it is `*` |
| `valid_from`, `valid_until` | RFC 3339 times, in order. The window is at most 90 days long and ends at most 90 days after the check |
| `revocation_endpoint` | An `https` URL |

An action is inside the mandate only when the window is open, its route matches an entry and its spend is at most
`max_spend_usdc`.

## 5. Results

| Field | Values |
|---|---|
| `principal_status` | `unasserted`, `verified_lei`, `invalid_lei`, `expired_credential`, `revoked_credential` |
| `principal_binding_level` | `entity_only`, `entity_plus_oor`, `entity_plus_oor_plus_auth` |
| `revocation_status` | `unknown`, `active`, `revoked` |
| `chain_status` | `unknown`, `valid`, `revoked_upstream` |
| `revoked_at_level` | `null`, `qvi`, `legal_entity`, `oor`, `auth` |
| `check_outcome` | `verified`, `not_checked`, `mismatch`, `invalid_delegation`, `expired` |

- `verified_lei` means that the check digits are right, and nothing more.
- An `auth_credential_said` without an `oor_person` is incomplete, so the level stays `entity_only`.
- `verified` needs three things: a valid structure, an `agent_key_id` found in the target's key set, and a signed revocation
  check under 24 hours old that reports the chain active.
- `not_checked` means that the structure passed and revocation was not checked. It MUST NOT be shown as verified.

## 6. Revocation

Revocation is unchecked by default: `revocation_status` is `unknown` and `revocation_unchecked` is `true`. A refresh returns a
signed check that is honoured for 24 hours, and only for the same LEI and credential. Revocation cascades: a revoked Legal
Entity credential invalidates every credential under it.

The network has no vLEI issuer status source configured today, so a live refresh reports `unknown`.

## 7. Context

`context` is a label: `healthcare`, `trade`, `ai_agent`, `supply_chain`, `finance` or `other`. Any other value is kept as sent,
with `context_recognized` set to `false`. It enforces nothing and is never a compliance claim.

## 8. Where it is used

| Use | Call |
|---|---|
| Attest an endpoint with a principal | `POST https://agent.caelaralabs.com/v1/agent-endpoint-attestation` (`principal`) |
| Refresh the revocation check | `POST https://agent.caelaralabs.com/v1/principal/refresh` |
| Check a receipt in the browser | https://caelaralabs.com/verify/ |

The network publishes this capability in its identity document, `/.well-known/open-edge.json`, as
`x-attest.principal_assertion`.
