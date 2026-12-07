<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/ba4fc657-2609-4a1a-a8ba-8d1aa67e11a9

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install --legacy-peer-deps`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Production Deployment

This app includes an Express server and must be deployed to a Node.js host; GitHub Pages alone cannot run it.

- Use Node.js 22.18 or newer.
- Build with `npm install --legacy-peer-deps && npm run build`; start with `npm start`.
- Set `NODE_ENV=production`, a stable random `SESSION_SECRET` (at least 32 characters), and `MESS_OWNER_PASSCODE` (at least 12 characters) in the host's secret settings before the first launch. Do not commit these values.
- On the owner's first sign-in, enter the owner's name and mess name; these are saved and displayed in the website banner.
- Attach persistent storage at the app's `data/` directory. The server stores its database there; use one server instance and keep tested backups.
- New student registrations remain pending until the mess owner approves them in the student directory.
