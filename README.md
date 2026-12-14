# Mithun Kumar - portfolio (3D fly-through)

Static site: HTML, CSS and JavaScript. The 3D world uses three.js (r128), loaded from cdnjs.

On large screens the page is a fly-through: scrolling moves the camera through a red 3D space and each section is a panel you fly into. On phones, small windows, reduced-motion settings and for search engines, the same content shows as a normal stacked page.

## Before you publish
1. Replace `https://YOUR-DOMAIN.com` in `index.html`, `robots.txt` and `sitemap.xml` with your real address.
   On Linux/macOS: `grep -rl "YOUR-DOMAIN.com" . | xargs sed -i 's#https://YOUR-DOMAIN.com#https://your-real-address#g'`
2. Upload the whole folder to GitHub Pages, Netlify or Vercel.
3. Add the site to Google Search Console and submit `/sitemap.xml`.
4. Put the link on your LinkedIn and GitHub profiles.

## Editing
- Text and links: `index.html` (each section is a `section.panel`)
- Colours and fonts: variables at the top of `css/style.css`
- Scroll behaviour, nav and contact form: `js/fly.js`
- 3D world (embers, orbs, gates, shapes): `js/scene.js`

## Notes
- The contact form uses Formspree (`https://formspree.io/f/xzegrzgo`). The endpoint is in two places: the `action` of the form in `index.html`, and `FORM_URL` in `js/fly.js`. Messages appear in your Formspree dashboard and are emailed to the address on your Formspree account.
- The form works two ways: normally it sends in the background and shows a thank-you message on the page; if JavaScript is unavailable it posts straight to Formspree. If sending fails, "Open Gmail" and "Use my email app" links appear with the message pre-filled.
- After changing files, hard-refresh the browser (Ctrl+F5) so it doesn't use an old cached copy.
- The WhatsApp link uses your phone number. Remove that line in `index.html` if you don't want it.
