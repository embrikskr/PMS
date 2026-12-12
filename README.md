# Fjordly

Utleiesystem (PMS) for korttidsutleie i Norden. Next.js 15 (App Router), TypeScript, Tailwind CSS v4.

## Struktur

- `src/app/(marketing)/` – offentlig nettside (forside, funksjoner, priser, …)
- `src/app/(auth)/` – innlogging og registrering (egen PR)
- `src/app/(app)/app/` – dashboardet (rute `/app/*`)
- `src/components/brand/` – logo, delt
- `src/components/marketing/` – komponenter for nettsiden
- `src/components/app/` – komponenter for dashboardet
- `src/app/globals.css` – delte merkevaretokens (`@theme`)

## Kom i gang

```bash
npm install
npm run dev
```
