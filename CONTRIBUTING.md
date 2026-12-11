# Project Context: Disco

## Product

Disco is a web application where people can create and share ideas and connect
with potential collaborators.

- Users can keep ideas private, share them with friends, or make them public.
- Members can send messages, manage friendships, and follow public profiles.
- AI features can enhance and analyze ideas and help users find investors.
- Users can receive notifications and report public ideas for review.

## Constraints

- Protect private and friends-only ideas and conversations using server-side
  authorization and database policies.
- Keep API keys and other secrets out of the repository and client-side code.
- Preserve each participant's conversation when another person deletes it from
  their own inbox.
- Reported ideas remain visible while they await review.
- Keep code clean, follow the project's style, and remove commented-out code.
- Run lint, tests, and the build before submitting changes. See
  [TESTING.md](TESTING.md) for commands and test limitations.

## Open questions

- What limits should apply to AI requests as usage grows?
- What review process should the team use for reported ideas?
- Which additional live integration and security tests should be automated?
- When should large feeds and conversation lists be paginated?

## Set up Disco locally

Install Git and Node.js 22 with npm. GitHub CI uses Node.js 22.22.2. A code
editor such as Visual Studio Code and a web browser are also useful. Verify the
installations in a terminal:

```bash
git --version
node --version
npm --version
```

Clone the repository, then install the frontend dependencies:

```bash
git clone https://github.com/Software-Engineering-Fall-26/SWE-ProjectDisco-SAR.git
cd SWE-ProjectDisco-SAR/packages/react-frontend
npm ci
```

`npm ci` installs React, Supabase's client, the test tools, and the other
packages in the lockfile. There is no separate Express backend to install.

### Configure services

For login and features that use the database, obtain the URL and public
anonymous key for a Supabase development project from a teammate or your own
project. Create a file named `.env` in the **repository root** (the
`SWE-ProjectDisco-SAR` folder) with:

```dotenv
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
GROQ_API_KEY=your_groq_api_key
```

Replace the placeholders with your development credentials. `GROQ_API_KEY` is
needed for AI features; those features also require a signed-in Supabase user.
Keep the Groq key server-side: never prefix it with `VITE_` or `NEXT_PUBLIC_`.
Do not commit the `.env` file or use a Supabase service-role key in the browser.
Restart the development server when environment variables change.

The development Supabase project needs the app's database tables, policies,
and relevant SQL scripts. Some baseline messaging and collaboration definitions
are not included in the repository, so coordinate setup with the team rather
than assuming the SQL files create a complete database. The [README](README.md)
describes feature-specific scripts and their prerequisites.

### Start the app

From `packages/react-frontend`, run:

```bash
npm run dev
```

Open the local URL printed in the terminal. Stop the server with `Ctrl+C`.
Install Chromium as described below before running the browser tests; it is not
required just to start the app.

## Team code style

Use clear names and keep components and functions focused on their purpose.
Follow the patterns already used in the surrounding code, match the exact
capitalization of filenames in imports, and remove unused and commented-out
code before submitting a change. Add or update tests when behavior changes.

### Formatting with Prettier

The root `.prettierrc` defines the team's formatting. It uses two spaces,
semicolons, double quotes, trailing commas, spaces inside object braces, and
parentheses around arrow-function parameters. The configured print width is 80
characters, and line endings are detected automatically.

You can install a Prettier extension in your editor and enable format on save.
To format a specific frontend file from `packages/react-frontend`, run:

```bash
npx prettier --write src/path/to/file.jsx
```

Review the resulting changes before committing.

### Checking with ESLint and Prettier

The frontend's `eslint.config.js` checks JavaScript and React, including React
Hooks rules. The normal lint command also checks Prettier formatting. Install
the project's dependencies and run it from `packages/react-frontend`:

```bash
npm ci
npm run lint
```

Fix reported issues and run the command again. Avoid disabling lint rules just
to make a check pass. GitHub Actions runs this lint command on pushes and pull
requests, along with the tests and build.

### Tests and build

Before submitting a change, run the following from `packages/react-frontend`:

```bash
npm test
npm run build
npx playwright install chromium
npm run test:ui
```

Chromium only needs to be installed initially or when Playwright requires an
updated browser. Vitest and React Testing Library cover unit and component
behavior; Playwright runs browser tests. See [TESTING.md](TESTING.md) for setup,
coverage, and the limits of automated tests.
