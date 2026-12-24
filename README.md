# Gomeroi Solutions CRM – Easy Deploy Version

## Fastest way to get a public link (free)

### Option A: Render.com (recommended – 5 minutes)

1. Go to https://render.com and sign up with your email (free, no credit card).
2. Click **New +** → **Web Service**.
3. Choose **Build and deploy from a Git repository** → **Public Git repository**.
4. Or better: create a free GitHub repo, upload these files, then connect it.
   - Simplest for beginners: download this folder, zip it, and use Render’s “Upload” if available, or push to GitHub.
5. Settings:
   - **Name**: gomeroi-crm
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `python server.py`
6. Click **Create Web Service**.

You will get a link like `https://gomeroi-crm.onrender.com` that works on any phone or computer, any Wi-Fi.

**Note**: Free tier sleeps after 15 minutes of no use. First visit after sleep takes ~30 seconds to wake up.

### Option B: Run locally (no account needed)

On one computer:
```
pip install -r requirements.txt
python server.py
```
Then share your local IP (same Wi-Fi only).

---

The `render.yaml` file is included so if you connect a GitHub repo, Render can auto-detect the settings.
