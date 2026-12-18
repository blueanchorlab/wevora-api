## What changed

<!-- Describe the user problem and the smallest useful change. -->

## Component

- [ ] OpenAPI contract (`spec/openapi.yaml`)
- [ ] SDK (`packages/sdk-ts`)
- [ ] MCP server (`packages/mcp-server`)
- [ ] Mock API (`packages/mock-api`)
- [ ] Tests / docs / examples
- [ ] CI / repository metadata

## Verification

<!-- Paste the actual commands and results (synthetic fixtures only). -->

- [ ] `npm test`
- [ ] `npm run validate:openapi`
- [ ] New behavior covered by tests/docs (success, Community gating if Pro, invalid input)

## Safety and boundary checklist

- [ ] Read-only GET only; no write/sending tools or license bypasses.
- [ ] No real user data, tokens, chat logs, credentials or private screenshots.
- [ ] No WeFlow/WeVora-derived engine code, native binaries, signing keys or payment code.
- [ ] No promise of an unimplemented or “coming soon” endpoint in README/docs/tests.
- [ ] Commits signed off under DCO (`git commit -s`); contribution licensed under Apache-2.0.
- [ ] I agree to follow the Code of Conduct.

## Notes / follow-up

<!-- Optional: compatibility notes, pricing wording changes, related issues. -->
