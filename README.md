# Portfolio — Surya Prakash Ediga

Modern, responsive single-page portfolio for a fresher Java Full Stack Developer.

## Run

- Open `index.html` directly in a browser, or
- Use a local server (recommended for best behavior).

## Run with backend (recommended)

This enables the Contact form to submit to a real API (`/api/contact`) and stores messages in `backend/messages.json`.

```bash
cd backend
npm install
npm run dev
```

Then open: `http://localhost:8080`

### Optional: make it send email to your inbox

By default, the backend **stores messages** in `backend/messages.json`.  
To also receive emails, configure SMTP and run the backend with environment variables (see `backend/.env.example`).

### Using VS Code Live Server

- Install **Live Server**
- Right-click `index.html` → **Open with Live Server**

## Customize

- Place your resume at `Surya_Resume.pdf` in the project root (same folder as `index.html`).
- Update the Projects GitHub button (currently a placeholder `#`) with your repository URL.

## Files

- `index.html`: sections + content
- `styles.css`: styling, responsive layout, animations, themes
- `script.js`: theme toggle, mobile nav, reveal on scroll, active nav state, contact mailto

