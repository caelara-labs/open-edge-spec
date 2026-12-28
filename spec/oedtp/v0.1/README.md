# Open Edge Discovery and Trust Protocol (OEDTP) v0.1

Status: **Draft 0.1.0**, the minimum complete discovery protocol. Published for implementation and review.

OEDTP is an open, vendor-neutral and tokenless protocol. With v0.1 any organization can publish what its network service
does on its own domain, register it with any registry, be discovered, and have anyone check the result with an
independent validator. Nothing in it requires an account, credential or service from any particular company.

## The loop

1. **Publish identity:** serve `/.well-known/open-edge.json` on your domain.
2. **Describe capabilities:** typed descriptors of inputs, outputs, versions and interfaces.
3. **Register:** submit your domain to any registry; the registry fetches your document from your domain.
4. **Discover:** search a registry by capability, or go straight to a known domain.
5. **Validate:** run `npx oedtp-verify <domain>`; the report is deterministic and says it is neither an endorsement nor a
   security certification.

## Files

| File | What it is |
| :--- | :--- |
| [SPEC.md](SPEC.md) | The normative specification |
| [WALKTHROUGH.md](WALKTHROUGH.md) | Publish, register, discover and validate on your own domain, step by step |
| [schemas/oedtp-identity.schema.json](schemas/oedtp-identity.schema.json) | JSON Schema (Draft 2020-12) for the identity document |
| [schemas/oedtp-capability.schema.json](schemas/oedtp-capability.schema.json) | JSON Schema (Draft 2020-12) for a capability descriptor |
| [registry-openapi.json](registry-openapi.json) | The registry interface (OpenAPI 3.2.1) |

The validator, CLI and reference registry are published as `oedtp-verify` (MIT, no dependencies).

## Not in v0.1

Trust scores, reputation, marketplace economics, pricing and settlement, signed execution receipts, execution standards,
multi-party verification, governance and registry federation. The state "Independently trusted" is reserved for a later
version.

## Implementations

- **Open Edge Network**, https://open-edge-network.pages.dev: the first live reference implementation. Identity document:
  https://open-edge-network.pages.dev/.well-known/open-edge.json

## License

Specification text: CC BY 4.0. Schemas, registry interface and validator: MIT. Anyone may implement, extend, fork or
re-host OEDTP. Extensions use member names that begin with `x-`.

Reference implementation powered by Caelara Labs · https://caelaralabs.com
