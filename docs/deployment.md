# AEGIS — Deployment

The frontend runs on **Vercel** and the backend on **Render**. The backend needs
an always-running process for its corridor engine and WebSockets, so it cannot
run as serverless functions.

| Part | Address |
|---|---|
| Frontend | <https://agies-envision.vercel.app> |
| Backend | <https://aegis-backend-4lzv.onrender.com> |

Both redeploy automatically when `main` is pushed. The steps below are for
setting up a new copy.

## 1. Backend on Render

1. In Render choose **New > Blueprint** and select this repository. Render reads
   `render.yaml`.
2. Enter `AEGIS_ADMIN_PASSWORD` and `AEGIS_DRIVER_PASSWORD`, 12 or more
   characters each. The secret key is generated.
3. When it is live, open `https://<your-service>.onrender.com/api/health`.

## 2. Frontend on Vercel

```bash
vercel login
vercel link                                # Root Directory: apps/web
vercel env add VITE_API_BASE production    # the Render URL, no trailing slash
git push                                   # or run: vercel --prod
```

`VITE_API_BASE` is compiled into the bundle, so redeploy after changing it. If
you import the repository in the Vercel website instead, set the Root Directory
to `apps/web`.

## 3. Restrict cross-origin access

Set `AEGIS_CORS_ORIGINS` in `render.yaml` to the exact Vercel URL and push.

## Logins

Usernames are `admin`, `driver1` and `driver2`; both drivers share one password.
With `AEGIS_ENVIRONMENT=production` the backend refuses to start on default or
short credentials. Production frontend builds do not pre-fill or show logins.

Admins can add drivers from the dashboard. On the free plan those accounts are
lost whenever the database resets (see below).

## Free plan limits

- The backend sleeps when idle, so the first request afterwards is slow.
- SQLite data is lost on every restart, sleep or deploy, and demo data is then
  seeded again. To keep data, attach a paid disk and point `AEGIS_DATABASE_URL`
  at it.
