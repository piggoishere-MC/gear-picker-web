# Gaming Gear Picker

A Flask + vanilla JS app that asks Gemini to recommend mice and keyboards
based on your specs, and lets you save picks to a wishlist.

## Run it locally

```bash
python3 -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# open .env and paste your real GEMINI_API_KEY (starts with AIza...)
# get one at https://aistudio.google.com/apikey

python app.py
# -> open http://localhost:5000
```

## Deploy to Render (free tier)

1. Push this folder to a GitHub repo. `.gitignore` already keeps `.env` out
   of version control — never commit your real API key.
2. Go to [render.com](https://render.com) → New → **Blueprint** → connect
   your repo. Render will read `render.yaml` and configure everything
   automatically.
   - If you'd rather set it up manually instead of using the blueprint:
     New → Web Service → connect repo → Build command
     `pip install -r requirements.txt` → Start command `gunicorn app:app`.
3. In the Render dashboard, under **Environment**, set `GEMINI_API_KEY`
   to your real key (the blueprint leaves this blank on purpose — you set
   secrets in the dashboard, never in a file that gets committed).
4. Deploy. Render gives you a free URL like
   `https://gaming-gear-picker.onrender.com` — that's a live, public site.

## Add a custom domain (optional)

1. Buy a domain (Namecheap, Cloudflare, Google Domains successors, etc).
2. In Render: your service → Settings → Custom Domain → follow the
   instructions to add a CNAME/A record at your registrar.

## Notes

- `/health` returns a simple JSON status — useful for uptime monitors.
- A basic in-memory per-IP rate limit protects your Gemini quota from abuse
  (`RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW` env vars to tune it). It resets on
  restart and isn't proxy-aware, so for real traffic swap in
  Flask-Limiter + Redis instead.
- The wishlist is stored in the browser's `localStorage`, not a database —
  it's per-device/per-browser, not synced across devices. If you want that,
  you'd add a small database (SQLite to start) and a couple more routes.
