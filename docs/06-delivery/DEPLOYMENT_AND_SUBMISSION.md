# Deployment and Competition Submission

## Deployment principles

- Use one web application deployment for the MVP.
- Configure provider secrets only as server-side environment variables.
- Do not assume hosted deployment can reach a developer's `localhost:11434` Ollama service.
- If production inference uses a hosted provider, disclose the data flow accurately.
- If local Ollama is required for a live demo, run the app and Ollama on the same demo machine or an explicitly secured network service.
- No database migration is required for the no-persistence MVP.

## Pre-deploy checklist

- [ ] Production build passes.
- [ ] `.env.local` and real secrets are not committed.
- [ ] Environment variables are configured on hosting platform.
- [ ] Hosted provider access / region / quota verified if used.
- [ ] Local-only mode behaves as advertised.
- [ ] Raw source data is not written to server logs.
- [ ] Request size / duration limits tested.
- [ ] Browser and mobile demo path checked against the deployed URL.
- [ ] Export / print verified in supported browser.
- [ ] README reflects actual setup and known limitations.

## Competition submission

The organizer's specific rules are unknown from the supplied PDFs. Confirm the official format, repository requirement, hosted URL requirement, video length, team information, and deadline before submission. Do not invent compliance claims.
