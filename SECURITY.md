# Security policy

## Reporting a vulnerability

Do not report exploitable vulnerabilities in a public issue. Use the repository's GitHub Security Advisories private reporting feature when enabled by the maintainer. Include the affected version, platform, impact, and a minimal reproduction.

Do not attach real tokens, credentials, private data, or unpublished research records.

## Supported release

Security fixes are applied to the current release line. Users should upgrade to the latest published release where possible.

## Credential handling

- Never commit .env files, API keys, gateway tokens, passwords, private keys, or DPAPI configuration files.
- Use GitHub Actions secrets only for automation that genuinely requires them.
- Do not put provider credentials into issue reports, test fixtures, source archives, or project files.
- Report suspected credential exposure promptly and revoke/rotate the exposed credential at its provider.

## Research-data security

Public examples and fixtures must use synthetic or properly licensed data. Do not publish restricted full text or private datasets merely to make a test reproducible.
