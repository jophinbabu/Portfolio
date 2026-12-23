# jophinbabu.in

Portfolio site for Jophin Babu, frontend developer. Live at **[jophinbabu.in](https://jophinbabu.in)**.

It shows selected work (ShopChat, BloodLink, the Amala Hospital HR app, RoadGuard AI and more), experience, skills and a contact form.

## Built with

- [Next.js](https://nextjs.org) (App Router), React and TypeScript
- Plain CSS with light and dark themes
- [EmailJS](https://www.emailjs.com) for the contact form
- Project images served from Supabase Storage, with local copies in `public/` as a fallback
- Vercel Analytics, Google Analytics and Microsoft Clarity
- Hosted on [Vercel](https://vercel.com)

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

### Environment variables

Create `.env.local` with:

```
NEXT_PUBLIC_EMAILJS_SERVICE_ID=
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=
NEXT_PUBLIC_SUPABASE_URL=          # optional; without it, images load from public/
NEXT_PUBLIC_SUPABASE_BUCKET=       # optional; defaults to portfolio-assets
```

## Project structure

```
src/app/          page, layout, sitemap and robots
src/app/play/     demos linked from the homepage, including a small BloodLink
src/app/demos/    demo code and the original versions
src/components/   navigation, project gallery, contact form, tracked links
src/lib/          image paths and screenshot lists
public/           images, resume and social preview image
```
