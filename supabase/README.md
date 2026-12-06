# World admin: online setup (one time, ~10 minutes)

The site is static (GitHub Pages). The buildings, their positions and colours, camera stops and
each project's popup (floor plans, PDFs, links) are **data**, stored in Supabase. You edit them at
`https://<your-site>/?admin` after signing in. Saving updates the live site, with no code and no redeploy.

## 1. Create the project
1. Sign up at https://supabase.com and create a **new project** (free plan is fine). Pick a region near you.
2. Wait until it finishes starting.

## 2. Create the table and file storage
1. In the project, open **SQL Editor** → **New query**.
2. Paste everything from `supabase/setup.sql` and press **Run**.

## 3. Create your admin login and lock sign-ups
1. **Authentication → Users → Add user → Create new user**: your email + a strong password.
   Tick "Auto confirm user".
2. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up".
   (Otherwise strangers could create an account and edit your site.)

## 4. Connect the site
1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
2. Put them in `web/src/backend/config.ts` (`url` and `anonKey`). Never use the `service_role` key.
3. Commit and push. GitHub Pages rebuilds once; from then on all edits happen in `/?admin`.

## 5. First save
Open `/?admin`, sign in, and press **Save & publish** once. That copies the current layout (the one
bundled with the site) into Supabase. Everything after that is edited online.

## Notes
- **Large GLBs** are compressed in your browser before upload (about 200k triangles, textures
  1024 px WebP). Files over ~300 MB, or Draco-compressed GLBs, should be reduced or re-exported
  from Blender first.
- **Free plan limits:** 1 GB of file storage, 50 MB per file. A compressed building is usually 1–10 MB.
- Removed buildings and files are deleted from storage when you **Save**.
