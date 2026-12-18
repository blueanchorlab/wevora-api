# Contributing to WeVora Agent Kit

Thanks for helping improve the open integration layer! Contributions are welcome for the SDK, MCP bridge, mock server, OpenAPI contract, tests, examples, translations and docs.

## Scope and red lines

- **Read-only.** This repository exposes GET tools only. Do not add message sending, database writes, account login, friend requests, scraping or automation of WeChat actions.
- **No engine code or binaries.** Do not submit WeFlow/WeVora-derived source, WCDB/`wx_key.dll` or other native libraries, license bypasses, extraction tools for unauthorized accounts, signing keys, payment/admin credentials or real user data.
- **Synthetic fixtures only.** Use fake names, wxids, tokens and messages in tests, issues and screenshots. Never paste real chat content, tokens or customer data.
- **Do not break the boundary.** Pro logic, entitlement enforcement and the official engine live in the closed-source app. The public SDK/MCP may display and classify server responses but must not implement license bypasses or copy private algorithms.

## Development

```bash
npm install
npm run build
npm test
npm run validate:openapi
```

- Node.js 20.19+ (24 LTS recommended).
- Keep runtime dependencies for the SDK at zero; prefer standard `fetch`/Web APIs. New MCP dependencies should be justified.
- Follow existing TypeScript conventions and keep `strict` passing. Do not disable type checks to silence errors.
- Formatting is 2 spaces, LF, UTF-8 (see `.editorconfig`); no build outputs or `node_modules` in Git.

## Changing the contract

Treat the OpenAPI file as the source of truth. A new or changed endpoint needs, as applicable:

1. `spec/openapi.yaml` (parameters, response schema, error codes, tier notes).
2. `packages/mock-api/src` synthetic behavior and data.
3. `packages/sdk-ts/src` typed method, exported types and `docs/api.md` if usage changes.
4. `packages/mcp-server/src/tools.ts` tool definition + handler + `docs/mcp.md`.
5. Tests in `test/` covering success, Community gating (if Pro), invalid input and secret exposure.
6. README/CHANGELOG mentions when user-facing behavior or pricing wording changes.

Do not document an endpoint that does not exist, a feature that is not implemented, or a fallback (e.g. returning a thumbnail as original) that would mislead an agent. Use exact server error semantics.

## Pull requests

- Keep changes focused; explain user problem and verification.
- Sign off your commits under the Developer Certificate of Origin (DCO):
  `git commit -s -m "your message"`.
- By contributing you agree your contribution is licensed under Apache-2.0 and you have the right to submit it.
- Update tests and docs together. Run `npm test` before pushing.
- Be kind and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security issues follow [SECURITY.md](SECURITY.md), not public issues.

By submitting a contribution you confirm it is original or properly licensed and contains no confidential third-party material.
