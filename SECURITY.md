# Security Policy

WeVora Agent Kit handles integration with private local chat data. We take security and privacy reports seriously.

## Reporting a vulnerability

**Do not open a public GitHub issue for security vulnerabilities.** Use the repository's **GitHub private vulnerability reporting** (Security → Report a vulnerability). If private reporting is not yet enabled, contact the maintainer through [wevora.me](https://wevora.me/#contact) and ask for a private security channel; do not include exploit details in a public post.

Please include: affected version/commit, component (SDK/MCP/mock/docs), reproduction steps that do not contain real user data or tokens, and impact. Use a synthetic token like `wevora_demo_token` and synthetic fixtures only.

We aim to acknowledge reports within 3 business days and agree on a disclosure timeline; this is a best-effort open-source project without a bug bounty or guaranteed SLA. Please allow a reasonable coordinated-disclosure window before publishing.

## In scope

- SDK (`packages/sdk-ts`): token handling, URL validation, redirects, error rendering, SSE parsing, prototype or input issues.
- MCP server (`packages/mcp-server`): environment handling, protocol output, tool errors, unexpected data exposure.
- Mock server (`packages/mock-api`): binding/auth/route boundary issues; remember mock data is synthetic and the demo token is public.
- Contract/docs: descriptions that would make users send tokens to non-loopback hosts or claim guarantees the code does not provide.
- Vulnerabilities in the official closed-source WeVora API app or its native components: not contained in this repository, but you can still report them privately so we can coordinate with the right maintainers.

## Out of scope

- Missing security headers on unrelated sites, social engineering, physical access, compromised local machine, or brute-forcing the local token without a concrete novel issue.
- Volumetric DoS against a loopback dev service.
- The official app's licensing disputes or reverse-engineering requests; see [docs/architecture.md](docs/architecture.md).
- The public mock token (`wevora_demo_token`) — it is not a secret and must never be used for real data.

## Security properties to preserve

- SDK/MCP connect only to loopback hosts by default and refuse non-loopback `baseUrl`; redirects are rejected to avoid bearer-token forwarding.
- New code uses `Authorization: Bearer` only. Do not add query-string token logging/examples; do not log headers or raw message bodies by default.
- No default telemetry, no cloud upload, no write tools, no database decryption/key code, no native binaries, no signing/payment secrets in this repository.
- Tests and docs use synthetic fixtures. Real tokens, chat text, contact details or screenshots belong nowhere in issues, PRs, commits or logs.

Thank you for helping keep users safe.
