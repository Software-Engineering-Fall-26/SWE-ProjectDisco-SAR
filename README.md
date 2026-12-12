# SWE-Project-SAR



9/24
I created a services and components folder within src so that everythign was more organized and scalable.

components/IdeaForm.jsx: Contains the form used to add new ideas or edit existing ideas. It manages the title and description input fields and sends the completed form data back to the Ideas page.

components/IdeasTable.jsx: Displays the current ideas in a table. Each idea contains Edit and Delete buttons that call functions provided by the Ideas page.

The components folder contains reusable interface elements. Keeping these components separate prevents the main Ideas page from becoming too large and makes them easier to modify or reuse.

Frontend Services
services/ideasApi.js: Contains all frontend requests to the Supabase `ideas` table, including the GET, POST, PUT, and DELETE requests for the signed-in user's ideas.

The services folder separates backend communication from the visual React components. If the backend URL or API implementation changes later, it can be updated in one location.

Frontend Pages Revamp Guide

Ideas.jsx: Coordinates the Ideas page. It loads ideas from the backend, stores them in React state, and connects the idea form and table to the API functions.
Login.jsx: Handles login and account creation through Supabase Auth.
Profile.jsx: Displays the signed-in user's username, email, and user id.
MyApp.jsx: Defines the application routes and shared page layout. It controls navigation between the Login, Ideas, and Profile pages.
main.jsx: Starts the React application and provides BrowserRouter, which enables navigation between pages.
main.css: Contains global styling and basic browser layout resets.
pages.css: Contains styling for the login page, sidebar, ideas form, ideas table, and profile page. Color variables are defined at the top of this file so the application theme can be changed from one location.

## Automated testing

Authentication uses tab-scoped session storage and signs the tab out after one
hour. Browser session restoration can retain tab storage; closing a tab does not
guarantee immediate server-side token revocation. In the Supabase dashboard,
configure the minimum password length to 12 under Auth password security so it
also applies outside the app. On supported plans, configure a one-hour time-boxed
session in Auth session settings to enforce a server-side session limit. Access
tokens can remain valid until expiry. Google sign-in and password recovery must be
tested with the project's configured redirect URLs.

For persistent idea analysis, run `supabase/analysis_cache.sql` after `schema.sql`.
Analysis is saved per idea and accessible only to its owner.

For reports that stay visible pending review, run `supabase/report_review_queue.sql`
after `idea_moderation.sql` and `notifications.sql`. Developers can review rows
in Supabase's `idea_reports` table, filtered by `review_status = 'pending'`.
Previously hidden ideas are not automatically restored.

AI features require `GROQ_API_KEY` in the server environment. For local Vite
development, place it in the repository-root `.env` and restart the dev server.
For a hosted deployment, configure it in the hosting project's server-side
environment for the appropriate deployment environment and redeploy. Do not
put the key in client-side `VITE_` or `NEXT_PUBLIC_` variables.

To enable deleting notifications, run `supabase/notification_deletion.sql` in
the Supabase SQL editor after `supabase/notifications.sql`.

To persist investor search results, run `supabase/investor_cache.sql` in the
Supabase SQL editor after `supabase/schema.sql`. Cached results belong to the
idea's owner and are removed when the idea is deleted.

For friend search and requests, run `supabase/friends.sql` in the Supabase SQL
editor after `profiles.sql` and `public_profiles.sql`. Only profiles marked public
are searchable. Existing requests and friendships remain visible to their participants
if a profile later becomes private.
To enable messaging a friend from the Friends panel, also run
`supabase/friend_messaging.sql` after the messaging tables and
`supabase/conversation_deletion.sql` are installed.
Run the latest `supabase/friend_messaging.sql` and then
`supabase/conversation_personal_deletion.sql` to enable personal conversation
deletion. Deleting a chat hides its prior messages for the current user only;
the other participant keeps their history. A new message can reopen the chat.
For following and public-idea notifications, run `supabase/following.sql`
after `friends.sql`, `notifications.sql`, `public_idea_board.sql`, and
`idea_moderation.sql`.
For friends-only idea sharing, run `supabase/friends_only_ideas.sql` after
`friends.sql`, `public_idea_board.sql`, and `idea_moderation.sql` before using
the updated frontend.

This project uses Vitest and React Testing Library for unit and system tests,
and Playwright for browser UI tests. Setup instructions, commands, the testing
levels, TDD evidence, required local downloads, and known limitations are in
[TESTING.md](TESTING.md).

From the repository root, run the unit and system suite with:

```powershell
npm test
```

Run browser UI tests with:

```powershell
npm run test:ui
```

# Final Deliverables

## Project Vision
A general-purpose website where users can share and organize their ideas, compare them with existing public ideas, receive novelty ratings, and find collaborators. _Has this idea been done before? Who wants to help me with my idea? How can I organize and track my ideas?_ These are all problems we aim to solve.

## UI Prototype
Below is our Figma link to the UI prototype from the beginning stages of our project:

[Clickable Figma UI](https://www.figma.com/make/49bp3RG7xZNdhFNw7epGfM/Clickable-Prototype-and-Class-Diagram?code-node-id=0-6&p=f&t=uMAq8tEPzyNM5FxW-0&fullscreen=1)

## Architecture Documents

### High-level architecture

Disco is a React web application hosted on Vercel. The browser connects to
Supabase for authentication, database operations, file storage, and real-time
updates. AI requests go through server-side endpoints, which verify the user's
Supabase session before calling Groq.

```mermaid
flowchart LR
    User[User's browser] --> FE[React frontend on Vercel]
    FE -->|Auth, data, files, real-time| Supabase[Supabase]
    Supabase --> DB[(PostgreSQL database)]
    Supabase --> Storage[Profile picture storage]
    FE -->|Authenticated AI requests| API[Server-side API endpoints]
    API -->|Verify session| Supabase
    API --> Groq[Groq API]
    FE -->|Account operations| Edge[Supabase Edge Functions]
    Edge --> Supabase
    Edge --> LinkedIn[LinkedIn API]
```

| Layer | Technologies and responsibilities |
| --- | --- |
| Frontend | React, React Router, and CSS provide the pages and navigation. Vite runs the local development server and builds the app. |
| Backend | Vercel serverless endpoints handle AI requests. Supabase Edge Functions handle operations such as account deletion and LinkedIn connection. Supabase database functions and policies enforce data access and support application workflows. |
| Database and storage | Supabase PostgreSQL stores application data; Supabase Auth manages accounts and sessions; Supabase Storage holds profile pictures; Supabase Realtime delivers updates. |

The frontend uses `@supabase/supabase-js` to communicate with Supabase. Tests use
Vitest, React Testing Library, and Playwright. ESLint and Prettier check code
quality and formatting.

### Code structure

- `packages/react-frontend/src/` contains React pages, application routes,
  styles, and authentication context.
- `packages/react-frontend/src/components/` contains reusable interface
  components; `src/hooks/` contains shared React hooks; and `src/services/`
  contains client-side data and API access.
- `packages/react-frontend/api/` contains hosted AI endpoint handlers;
  `packages/react-frontend/server/` contains their shared server logic and the
  local Vite API plugin.
- `packages/react-frontend/tests/` and test files alongside the source contain
  browser, component, and unit tests.
- `supabase/` contains SQL scripts for tables, policies, and database functions;
  `supabase/functions/` contains Edge Functions. Some baseline database
  definitions are hosted in Supabase and are not included in this repository.

### Third-party services and APIs

- **Supabase:** PostgreSQL database, authentication, storage, real-time updates,
  and Edge Functions.
- **Groq API:** idea enhancement, idea analysis, public-content screening, and
  investor search. The API key is kept on the server.
- **LinkedIn API:** optional account connection and profile information through
  the LinkedIn OAuth flow.
- **Google:** optional sign-in through Supabase Auth.
- **Vercel:** frontend hosting and serverless AI endpoints.

## Final SRD Document
Below is our SRD Document link:

[SRD](https://docs.google.com/document/d/1Df4Re54w3xq2j8Gf5KMSonTuoewKuoClnR8O9ZVrB1g/edit?usp=sharing)

**NOTE**: The SRD.docx included in the repository is inaccurate and this link is the path to the updated, accurate SRD. Any information on the SRD should be found in this link and _not_ in the SRD.docx file.

## Development Environment Setup
Our Contributing information can be found here in the [CONTRIBUTING.md](CONTRIBUTING.md) file.

## Class (Data Models) Diagram

![Disco class diagram showing users, ideas, messages, conversations, interests, collaboration requests, comments, and notifications](docs/class-diagram.png)
