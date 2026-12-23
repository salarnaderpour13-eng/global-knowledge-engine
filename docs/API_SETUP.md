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

## 2. GKE gateway token (GKE_API_TOKEN)

This is **not** an OpenAI, Gemini, or Anthropic key. It authenticates a client to a separately hosted GKE gateway.

- The GKE service operator generates and configures this secret on the server.
- The operator must issue a token to each authorized user through a private channel.
- The public GKE demo currently has no self-service token registration or public token-issuing flow.
- The gateway health endpoint only confirms that the service responds; it does not grant access.
- If you do not have a token from the GKE service operator, leave the gateway token field empty and continue using local/bundled data and the separate **AI Models** provider configuration.
- If you self-host the GKE gateway, generate a unique random secret of at least 32 characters, configure it as the server's GKE_API_TOKEN environment variable, and provide the matching value only to authorized clients. Use HTTPS for remote access and never publish the secret.

Never place a real token in source code, README files, issue reports, screenshots, or public chat.

## Which one do I need?

- Want to test an AI model in the prompt playground? You need a provider API key.
- Want to run cloud graph jobs through the hosted GKE gateway? You need a GKE-issued gateway token.
- Want to explore the bundled dashboard and local data? You do not need either key.
