# Hachi & Lota web

Next.js 15 app for the Hachi & Lota shop and admin. The API lives in the `Leuzien` repo.

A new developer can run both repos in about 30 minutes. Start the API first.

## Need

- Node 20
- The API running at `http://localhost:8080`

## 1. Install

```bash
npm install
```

## 2. Configure

```bash
cp .env.example .env.local
```

Set:

```
BACKEND_URL=http://localhost:8080
INTERNAL_KEY=change-me-internal-key
REVALIDATE_SECRET=change-me-revalidate-secret
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Hachi & Lota
```

`INTERNAL_KEY` and `REVALIDATE_SECRET` must match the API.

## 3. Run

```bash
npm run dev
```

Open `http://localhost:3000`. The browser talks only to this app. This app proxies `/api/*` to the Go API.

Log in with the seed admin from the API README.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server |
| `npm run build` | Production build |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

## More

- API setup: the `Leuzien` README
- Deploy: `Leuzien/docs/design-v2/07-deployment-guide.md`
