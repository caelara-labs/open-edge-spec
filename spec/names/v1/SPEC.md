# name.oen: name resolution

Version 1 · Open Edge Network, by Caelara Labs (https://caelaralabs.com)

A `.oen` name, for example `demo.oen`, resolves to a public record: the endpoints and payment addresses its holder published,
and a signed credential that anyone can verify offline.

**A `.oen` name is not a public DNS name.** It is resolved only by asking the resolver below. Software that does not ask the
resolver does not recognise it.

The words MUST, MUST NOT and SHOULD are used as in RFC 2119.

## 1. Names

A name is a handle followed by `.oen`. A handle is 3 to 32 characters: lower-case letters `a` to `z`, digits and single hyphens,
with no hyphen at either end. Input is trimmed and lower-cased, and the `.oen` suffix is optional in a request. Some handles are
reserved, and handles that could be mistaken for a well-known name are refused.

### 1.1 Handles of listed emitters

A server that passes the six live receipt checks at `https://caelaralabs.com/network/` has the handle `<id>.oen`, where `<id>` is the
twelve hex characters of its listing. It also has its host name with hyphens for dots, `api-example-com.oen` for `api.example.com`, when
that name is valid and free. Both are free of charge and cannot be claimed by anyone else.

One listing, the first outside server with a signed claim (Founding #001), also has `001.oen` and, when it is valid and free, the first label of
its registrable domain: `example.oen` for `api.example.com`. They follow the same rules as its other handles.

Their record has an `emitter` object: `domain`, `kid`, `x` (the Ed25519 public key), `jwks_uri`, `network_url`, `handles` and
`last_passed`. The same object is in the signed statement (section 4), where `operator_proof` is the RFC 7638 thumbprint of that key in
hex. `wallets` is empty. The record is `suspended` while the last full pass is more than 14 days old, and its credential ends then.

## 2. Resolving

```
GET https://api.caelaralabs.com/v1/names/resolve?name=demo.oen
GET https://api.caelaralabs.com/v1/names/resolve?domain=example.org
```

Resolving needs no key. The second form finds the name attached to a custom domain. Answers carry
`Access-Control-Allow-Origin: *` and may be cached for 15 seconds.

| Answer | Meaning |
|---|---|
| `registered: true`, `state: "active"` | The full record (section 3) |
| `registered: true`, any other `state` | The name is `withdrawn` or `suspended`. No address is returned, and a client MUST NOT use one it saw before |
| `registered: false` | No record. `available` says whether the name can be claimed; when it cannot, `reason` says why |
| HTTP 400, `error: "invalid_name"` | The input is not a valid name |
| HTTP 503, `error: "names_unavailable"` | The records cannot be reached. A client MUST NOT fall back to an old address |

### 2.1 The short answer

```
GET https://api.caelaralabs.com/v1/names/demo.oen
```

No key and no header is needed. The `.oen` suffix is required in this form.

| Field | Meaning |
|---|---|
| `name`, `proof_url` | The name and its public page |
| `addresses[]` | `network` (CAIP-2), `address`, `proven_by`. Empty when the holder listed none |
| `kid`, `binding_sig` | The signing key, and `receipt.token` of the credential (section 4): an Ed25519 compact JWS |
| `anchor` | The key set that holds `kid`, always `https://caelaralabs.com/.well-known/jwks.json` |
| `binding` | The signed statement (section 4). Its canonical SHA-256 is the token's `oen_receipt_hash` |

| Answer | Meaning |
|---|---|
| HTTP 404, `error: "unknown_name"` | No active record. `state` is present when the name exists but is `withdrawn` or `suspended` |
| HTTP 400, `error: "malformed_name"` | The input is not a valid name |
| HTTP 503, `error: "names_unavailable"` | The records cannot be reached |

### 2.2 The name in an answer

An HTTP 402 answer of Open Edge Network's own gates ends with `principal`, `proof_url`, `anchor` and `kid`. Signed answers carry
`X-OEN-Principal`, `X-OEN-Proof-Url` and `X-OEN-Anchor` beside the `oen-receipt/1` headers; they are not among its six leaves. In both places the
name is a claim. A reader MUST check it against the record, and MUST take the key set from the address it already knows, never from
the answer. A 402 answer is not signed: its name is proved only when `payTo` is one of the record's `addresses`.

## 3. The record

JSON Schema: [`name-record.schema.json`](name-record.schema.json). A captured answer:
[`examples/demo.resolve.json`](examples/demo.resolve.json).

| Field | Meaning |
|---|---|
| `name`, `state`, `registered_at`, `updated_at` | The name and its current state |
| `display_name`, `about` | Text chosen by the holder. It is not checked for truth |
| `wallets[]` | `network` (CAIP-2), `address`, `proven_by`, `proven_at` |
| `endpoints[]` | At most five: `type` (`website`, `mcp`, `a2a`, `openapi` or `http`) and an `https` `url` |
| `web` | Where the name's page, agent card and credential are served |
| `custom_domain` | Present when the holder proved control of a domain |
| `reputation` | A risk score with its own `scale` text, or `null` |
| `credential` | The signed credential (section 4) |
| `endorsement` | Always `false`: a record is not a recommendation |

Every address in `wallets` was signed for by its own wallet before it was published. `proven_by` names the method:
`personal_sign`, `eip1271` or `ed25519`.

## 4. The credential

JSON Schema: [`name-credential.schema.json`](name-credential.schema.json). A captured credential:
[`examples/demo.credential.json`](examples/demo.credential.json).

`credential.statement` says what the name mapped to when it was signed. To verify it offline:

1. Write `statement` as canonical JSON: object keys sorted, no whitespace. Its SHA-256 MUST equal `receipt.receipt_hash`.
2. Rebuild the six `oen-receipt/1` leaves from `receipt.request`, `receipt.status`, `receipt.content_type`,
   `receipt.receipt_hash` and `receipt.timestamp` (see [the receipt specification](../../receipts/v0.1/SPEC.md)). The root MUST
   equal `receipt.merkle_root`.
3. Verify `receipt.token`, an Ed25519 compact JWS, with the key its `kid` names in the published key set
   (`verify.jwks_uri`).
4. The token's `kind` MUST be `oen_name`. Its `name`, `oen_receipt_hash` and `oen_merkle_root` MUST equal the values above, and
   its `exp` MUST be in the future.

A valid credential shows that one key held the name and that each listed address was signed for by its own wallet on the date
issued. For an emitter it shows that the host answered the six checks with the key in `emitter`. It says nothing about who the holder is.

## 5. Passing a resolution on

A service that checked a name can sign that it did, with its own key. The next party can do the same about that service:

`A names its principal -> B resolves it -> B names its own principal -> C resolves B`

Each hop is one `oen-resolution/1` record. Open Edge Network issues none, signs none and is not told about them.

| Field | Meaning |
|---|---|
| `format` | `oen-resolution/1` |
| `signer_principal` | The `.oen` name the signer states as its own (B) |
| `subject_principal` | The `.oen` name the signer resolved (A's) |
| `outcome` | Always `verified`. A name that did not verify gets no record |
| `proves` | What the signer's check showed: `receipt`, `payment_address` or `name_only` |
| `anchor` | The key set the name was checked against, always `https://caelaralabs.com/.well-known/jwks.json` |
| `key_id` | The id of the signer's own Ed25519 key. It MUST NOT start with `oen-`, which marks the network's keys |
| `timestamp` | UTC, whole seconds, for example `2027-01-01T12:00:00Z` |
| `depth` | The place of this hop in the chain as the signer counts it: 1 or more |
| `signature` | Ed25519, base64url without padding |

The signed text is `oen-resolution/1:` followed by the canonical JSON (section 4) of every field except `signature`. A reader MUST
refuse a record with a missing, extra or malformed field.

A valid signature shows that the holder of that key made this statement. It shows nothing more, so a reader:

- MUST take the signer's public key from a source it already trusts, never from the record or the message that carried it. A
  `.oen` record does not list its holder's signing keys, except the `emitter` key of section 1.1. An `https` endpoint in the signer's own signed record is one place to look.
- MUST resolve `signer_principal` itself before it relies on that name.
- SHOULD resolve `subject_principal` again when the result matters. The record is the signer's word, and the name may have changed since.
- MUST NOT read `depth` as proof of the hops before it. Each hop has its own record.

The record does not say which answer was checked, and it has no end date. A reader decides how old a `timestamp` may be.

Reference code: `createResolutionRecord` and `verifyResolutionRecord` in
[`@caelaralabs/oen-resolve`](https://github.com/caelara-labs/oen-verify/tree/main/packages/oen-resolve), with a fixed test vector.

## 6. Before you rely on an address

- Resolve again just before use. A credential can outlive the record it describes; `statement.status_url` has the current one.
- Show the resolved address to the person or policy that approves the action.
- Treat `display_name` and `about` as untrusted text.

Resolution moves no funds, and the network never holds any.
