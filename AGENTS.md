# ISIS Flow

Read docs/REQUIREMENTS.md and docs/IMPLEMENTATION_STATUS.md before changes.

## Product constraints

Single professional, Carla Isis, ISIS VITALITÉ. Portuguese Brazilian interface, BRL, DD/MM/YYYY and America/Sao_Paulo. Tablet-first offline PWA running entirely on the wife's iPad. Production hosting contains static files only. No backend, remote database, telemetry, external CDN, patient data uploads or paid mandatory services. Original design using pink, nude, white and soft gray.

## Architecture

User-approved exception (2026-11-29): private Cloudflare R2 stores encrypted external backups through an authenticated Pages Function. Clinical work remains local/offline. No plaintext patient data or vault passwords may leave the device. Recovery uses a separate random code plus the vault password. Never commit recovery codes; only the SHA-256 verification hash is deployable.

.NET 10 standalone Blazor WebAssembly. Domain contains independent models and business rules. Application coordinates use cases. Infrastructure encapsulates IndexedDB, Web Crypto and backups. UI contains reusable components. Web bootstraps the app. Nullable types and async operations required. Use decimal for money and explicit rounding. Related operations must commit atomically and resist retries and concurrent tabs.

## Security

Encrypt clinical data, images and documents at rest using AES-GCM via Web Crypto. Generate fresh IVs and random salts. Keep decrypting keys only in memory, never persist plaintext password or keys. Lock on inactivity and clear decrypted UI state. Validate imported backup schema, integrity and size before replacement. Never log patient data, credentials or keys. No localStorage for sensitive data. Export external encrypted backups explicitly. Never claim external backup success just because a download started.

## Quality

Implement working normal entry points, persist data, handle errors, validate inputs and test relevant business rules and browser infrastructure. No production mock records, inert buttons or claims of completion without evidence. Clinical finalized records require revisions. Prevent negative stock and duplicate finance entries. Confirm destructive actions. Use fictitious test data only. Physical iPad validation and professional clinical template approval are required before real use. Keep status, test results and limitations truthful.

## Collaboration

Coordinate file ownership before parallel edits. Preserve existing work. Commit small verified changes. Do not store credentials in repository. Deployment requires real authenticated provider access and HTTPS smoke tests. Do not claim publication until verified.
