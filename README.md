# Dashboard

React frontend for monitoring a home server: host and container metrics, events and problems. All data
comes from [management-api](../management-api); its endpoints are described in that repo's `docs/api.md`.

## Running it

```
npm install
npm run dev
```

In development, Vite forwards `/api` to a running deployment; set `API_TARGET` to use another one (see
`vite.config.ts`). In production, nginx serves the built files and forwards `/api` (`Dockerfile`,
`nginx.conf`).

## Structure

| Folder | |
|---|---|
| `src/api/` | What the API offers: schemas, types, queries and mutations (`client.ts` builds them), stream URLs |
| `src/data/` | How the app uses it: the cache, live streams, and the loaders that combine history and live data. May import from `api/`, never the other way round |
| `src/routes/` | Which URL shows which page, and who may see it. Pages that need a login are in `routes/_app/` |
| `src/pages/` | One folder per page |
| `src/layout/` | The frame around the pages: top bar, tab bar, account menu |
| `src/widgets/` | Show the data a page gives them; don't load anything themselves |
| `src/components/` | Building blocks without knowledge of the app's data |
| `src/styles/`, `src/theme/` | Design tokens, themes and looks, and choosing one (saved per device) |

## Login

A session cookie that only the browser and the server can see. The app knows who is logged in from
`GET /api/user`, cached as `currentUserQuery`; when that becomes `null`, the login page opens.

## Stack

TypeScript, React, TanStack Router and Query, React Aria Components, Zod, CSS Modules, Vite.
