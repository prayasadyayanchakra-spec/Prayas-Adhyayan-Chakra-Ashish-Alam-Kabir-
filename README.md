# Prayas Adhyayan Chakra

The PACB organization portal, built with Next.js, React, and TypeScript.

## Run locally

1. Install Node.js and npm.
2. Install dependencies with `npm install`.
3. Copy `.env.local.example` to `.env.local` and fill in the credentials for your development environment.
4. Start the development server with `npm run dev`, then open `http://localhost:3000`.

Never commit `.env.local` or share its secrets.

## Supabase

The server uses Supabase when both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured. Apply the SQL migration in `supabase/migrations/` to your Supabase project before using it. Keep the service-role key server-side; do not expose it through `NEXT_PUBLIC_*` variables or client code.

Without Supabase configuration, the app uses the existing Google Sheets backend.

## Deploy

Connect the repository to Vercel and configure the required environment variables in the Vercel project settings. Use separate Supabase projects and credentials for preview/development and production.
