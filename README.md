# Open Edge specifications

[![OEN Verified](https://github.com/caelara-labs/open-edge-spec/actions/workflows/oen-trust-audit.yml/badge.svg)](https://caelaralabs.com/audit/)

The open specifications behind Open Edge Network: how a service describes itself, how an answer is proven, how an agent states
who it acts for, and how a name resolves. Anyone can implement them, with no account and no permission.

Caelara Labs is the company. Open Edge Network (OEN) is the non-custodial Universal Trust Infrastructure created by Caelara Labs.

| Specification | What it defines | Read |
|---|---|---|
| **OEDTP v0.1** | `/.well-known/open-edge.json`: publish, describe, register, discover and validate a network service | [SPEC](spec/oedtp/v0.1/SPEC.md) · [walkthrough](spec/oedtp/v0.1/WALKTHROUGH.md) |
| **`oen-receipt/1`** | Execution receipts: a body hash, an RFC 6962 Merkle root and an Ed25519 signature | [SPEC](spec/receipts/v0.1/SPEC.md) · [test vectors](spec/receipts/v0.1/vectors) · [conformance suite](conformance) |
| **`oen-vlei-principal/1`** | The legal entity an agent acts for, and its mandate | [SPEC](spec/principal/v1/SPEC.md) |
| **`name.oen`** | Resolving a name to endpoints, addresses and a signed credential, and passing a resolution on (`oen-resolution/1`) | [SPEC](spec/names/v1/SPEC.md) · [code](https://github.com/caelara-labs/oen-verify/tree/main/packages/oen-resolve) |

## Schemas

All are JSON Schema Draft 2020-12.

| Document | Schema |
|---|---|
| `open-edge.json` | [`oedtp-identity.schema.json`](spec/oedtp/v0.1/schemas/oedtp-identity.schema.json), which uses [`oedtp-capability.schema.json`](spec/oedtp/v0.1/schemas/oedtp-capability.schema.json) |
| Principal object | [`principal.schema.json`](spec/principal/v1/principal.schema.json) |
| Name resolver answer | [`name-record.schema.json`](spec/names/v1/name-record.schema.json) |
| Name credential | [`name-credential.schema.json`](spec/names/v1/name-credential.schema.json) |

A small valid `open-edge.json` to start from: [`examples/open-edge.json`](examples/open-edge.json).

## Check your own service

```bash
npx oedtp-verify example.org
```

The validator reports whether your published documents follow OEDTP v0.1. A pass is not an endorsement or a security
certification.

## Check an `oen-receipt/1` implementation

```bash
node conformance/run-conformance.mjs
```

It checks a fixed set of receipts, two valid and four that must be refused, with no dependencies and no network. The layout is in
the [specification](spec/receipts/v0.1/SPEC.md#conformance).

## Check this repository

```bash
npm ci && npm test
```

The tests compile every schema, validate every example, and verify the signed vectors offline.

## Contributing

Open an issue for a question or a proposed change. A change that would break an existing implementation goes into a new version.
To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

Specification text: CC BY 4.0. Schemas, examples, test vectors and code: MIT, see [LICENSE](LICENSE).
