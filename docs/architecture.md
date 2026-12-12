# Disco architecture

Disco is a React web application. Its browser frontend uses Supabase for
authentication, database access, profile picture storage, and real-time updates.
Authenticated server-side endpoints call Groq for AI features. Vercel hosts the
frontend and AI endpoints; Supabase also runs database functions and Edge
Functions.

| Layer    | Technologies and responsibilities                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React, React Router, CSS, Vite, and the Supabase JavaScript client provide pages, navigation, and access to Supabase services.                        |
| Backend  | Vercel serverless endpoints handle AI requests; Supabase Edge Functions handle operations such as account deletion and LinkedIn connection.           |
| Data     | Supabase PostgreSQL stores application data. Supabase Auth handles accounts and sessions, Storage holds profile pictures, and Realtime sends updates. |

## Repository structure

- `packages/react-frontend/src/`: application pages, routes, styles, and auth.
- `packages/react-frontend/src/components/`: reusable interface components.
- `packages/react-frontend/src/hooks/`: reusable React hooks.
- `packages/react-frontend/src/services/`: client-side database and API access.
- `packages/react-frontend/api/`: hosted AI endpoint handlers.
- `packages/react-frontend/server/`: shared AI logic and the local Vite plugin.
- `packages/react-frontend/tests/`: browser tests; unit and component tests also
  live alongside the code they test.
- `supabase/`: SQL scripts for database tables, policies, and functions, and
  `supabase/functions/` for Edge Functions. Some baseline database definitions
  exist only in the hosted project.

## External services

The app uses Supabase services, Groq for AI features, LinkedIn for optional
account connection, Google for optional sign-in through Supabase, and Vercel for
hosting. Server-side secrets stay outside the frontend and repository.

See the [README](../README.md) for a high-level diagram and
[CONTRIBUTING.md](../CONTRIBUTING.md) for local setup.
