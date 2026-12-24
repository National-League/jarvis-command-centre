# JARVIS Command Centre — Version 3.0

A web-based AI command centre with voice wake phrase, local chat history, browser shortcuts, and an optional restricted Home Assistant integration.

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your AI API key. Keep it private.
5. Optional: configure Home Assistant using the notes below.
6. Run `npm start`, then open `http://localhost:3000`.

## Home Assistant setup (optional)
- Set `HA_URL` to your Home Assistant base URL.
- Set `HA_TOKEN` to a Home Assistant long-lived access token. Treat it like a password.
- Set `HA_ENTITY_IDS` to a comma-separated allowlist of exact entity IDs.
- The dashboard displays only allowlisted entities.
- The server only permits toggling allowlisted `light.*` and `switch.*` entities. It does not expose arbitrary Home Assistant service calls.
- The UI asks for confirmation before each toggle.
- Use a trusted local network or HTTPS reverse proxy. Do not expose this server to the public internet as-is.

## Computer controls
A normal website cannot safely launch arbitrary desktop applications or operate the computer's files and operating system. This version includes browser-safe shortcuts to common websites. True desktop controls need a separately installed local companion with a narrow app allowlist, explicit user approval, authentication, and no arbitrary shell-command endpoint. That companion is not included or active in this version.

## Voice and privacy
- Press **ENABLE HEY JARVIS** and grant microphone permission.
- Keep the tab open and browser active. Wake-word listening is not a hidden background service.
- Browser speech recognition support varies by browser.
- Chat history is stored in this browser profile when the toggle is enabled.
- API usage may incur charges. Add authentication and rate limiting before any public deployment.

## Deployment note
Do not publish API keys, Home Assistant tokens, or a real `.env` file. Configure secrets in the hosting provider's environment-variable settings. Add authentication and rate limiting before making this app publicly accessible.
