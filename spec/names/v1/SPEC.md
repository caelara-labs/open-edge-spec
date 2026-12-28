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
issued. It says nothing about who the holder is.

## 5. Before you rely on an address

- Resolve again just before use. A credential can outlive the record it describes; `statement.status_url` has the current one.
- Show the resolved address to the person or policy that approves the action.
- Treat `display_name` and `about` as untrusted text.

Resolution moves no funds, and the network never holds any.
