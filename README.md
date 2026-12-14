This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# MontagePK Supabase deployment

The storefront reads catalog data from the hosted Supabase project `zwipimveroihwqcgmiwb`.
Set these environment variables for the deployment:

```text
SUPABASE_URL=https://zwipimveroihwqcgmiwb.supabase.co
SUPABASE_PUBLISHABLE_KEY=<the project's active publishable key>
```

The database schema is in `supabase/migrations/`, and `supabase/seed.sql` contains the catalog snapshot copied from the local Supabase stack on 14 December 2026. The five demo images referenced by `product_media` are served from `public/demo-media/`. Keep the publishable key in the hosting environment; `.env.local` stays untracked.
