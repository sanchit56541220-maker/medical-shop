# MedDesk — Medical Store & Owner Panel

Public medical store storefront and shop owner admin panel with live Firebase sync, CSV import/export, printable QR code poster, and standalone HTML downloads.

## Publish on GitHub Pages

1. Push this repository to GitHub (main branch).
2. In your repository on GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The included workflow (`.github/workflows/deploy-pages.yml`) will automatically build the app (`dist/`) and publish it.

> **Do not select "Deploy from a branch (`main` / root)"**, because Vite source files (`src/main.tsx`) must be built into `dist/` first.

## Enable Owner Sign-In on GitHub Pages

If you want Google Sign-In and live database writes on your published GitHub Pages URL:

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Add your GitHub Pages host (for example, `<your-username>.github.io`).

## Standalone Single-File Option

Open **Owner Panel → Export & Backup** inside the app to download self-contained `medical-store.html` and `medical-store-admin.html` files that work on any static host without a build step.
