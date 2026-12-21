# Orvyn (modern Next.js version) — completed additions
Added on top of the ChatGPT-built version, only what was missing:
- 6 interface languages (ar/en/fr/es/tr/ur) with full-interface translation
  layer (src/app/i18n.tsx + i18n-dict.json, 569 phrases), instant switch,
  automatic RTL/LTR, dynamic content covered.
- Guest read-only browsing: server `guest` action (no account created),
  client write guard prompting signup on any interaction.
- Multiple sign-in: email, phone OTP (dev code on screen until Twilio keys
  are set), Google/Apple buttons wired to env keys (GOOGLE_CLIENT_ID /
  APPLE_CLIENT_ID) with a clear message until configured.
- Nearby people by city AND country (country field in profile).
- Smart people recommendations (shared interests, city/country, verified)
  ordering follow suggestions.
Run: set DATABASE_URL (Postgres), npm install, npm run dev.
Audit: node tests-audit.mjs
