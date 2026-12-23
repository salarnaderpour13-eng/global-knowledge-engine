# GKE API and AI Provider Setup

This project has two separate credential types. They are not interchangeable.

## 1. AI model provider API key

Use this only when you want to connect an external AI model in **AI Models**.

Create a key from the official provider console:

| Provider | Official key page | API style in GKE |
| --- | --- | --- |
| OpenAI | https://platform.openai.com/api-keys | OpenAI-compatible |
| Google Gemini | https://aistudio.google.com/app/apikey | Gemini |
| Anthropic | https://console.anthropic.com/settings/keys | Anthropic |
| OpenRouter | https://openrouter.ai/settings/keys | OpenAI-compatible |
| Groq | https://console.groq.com/keys | OpenAI-compatible |
| Mistral | https://console.mistral.ai/api-keys/ | OpenAI-compatible |
| DeepSeek | https://platform.deepseek.com/api_keys | OpenAI-compatible |

Provider consoles, account requirements, model availability, pricing, free allowances, rate limits, and retention policies can change. Check the provider's current terms before use. API billing is separate from a ChatGPT or other consumer chat subscription. If account age, identity, or payment requirements apply, follow them and involve a parent or guardian where required.

In GKE, open **AI Models**, select the matching API style, then enter the provider's exact endpoint, model identifier, and API key. Test the connection before saving. A provider key is a private credential: do not commit it to Git, include it in screenshots, or paste it into public issues.

For the browser version, model calls are made from the browser. The provider endpoint must permit the browser's CORS origin. Do not use this client-side setup for confidential prompts or sensitive data. Web and Windows currently keep provider credentials only in the active browser session; Android uses the platform keystore integration when available.

## 2. Personal GKE gateway access

The hosted gateway supports direct self-service registration. You do not need an operator-issued shared token, a Box account, an email address, or an AI-provider API key to create a GKE gateway account.

1. Open **Connect to GKE** in the Web or Android app.
2. Select **Create account and get key**.
3. Copy the new personal token. It is displayed only once.
4. Paste it into the personal access-key field and select **Save connection**.
5. Use **Check quota** to view the current UTC-month allowance.

Each new account receives up to **25 cloud graph jobs per UTC calendar month**. Registration is rate-limited to five accounts per source IP per UTC day. The gateway stores only a SHA-256 hash of each personal token, scopes job-status lookups to the owning account, and supports token rotation and account revocation.

### Account API

| Method and path | Purpose |
| --- | --- |
| `POST /api/register` | Create an account and issue a one-time personal token |
| `GET /api/account` | Read account ID and monthly usage |
| `POST /api/account/rotate` | Revoke the current token and issue a replacement |
| `POST /api/account/revoke` | Permanently revoke the account token |

All account-management endpoints except registration require `Authorization: Bearer <personal-token>`. Keep the token private. It cannot be recovered after it is lost; while you still have it, rotate it to replace the key. After account revocation, create a new account to use the service again.

The previous shared gateway credential remains temporarily supported for compatibility with existing installations. New users should create their own personal account instead of sharing or copying that credential. The public health endpoint reports service availability only and does not grant access.

For a self-hosted Python mobile API, the existing `GKE_API_TOKEN` environment variable remains the server-wide bearer credential. Use a random secret of at least 32 characters, configure it only on the server, and never place it in source code or public configuration.

Never place a real token in source code, README files, issue reports, screenshots, or public chat.

## Which one do I need?

- Want to test an AI model in the prompt playground? You need a provider API key.
- Want to run cloud graph jobs through the hosted GKE gateway? You need a GKE-issued gateway token.
- Want to explore the bundled dashboard and local data? You do not need either key.
