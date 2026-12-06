// Supabase connection for the online admin (/?admin).
// Paste your project's values here (Supabase dashboard → Project Settings → API):
//   url     = "Project URL"
//   anonKey = the "anon" / "public" key. It is MEANT to be public: what it can do is limited by the
//             security rules in supabase/setup.sql (anyone may read; only your admin login may write).
// Never put the "service_role" key here.
// Leave both empty to run without a backend (on localhost the admin then saves into the project files).

export const SUPABASE = {
  url: '',
  anonKey: '',
  bucket: 'world', // storage bucket for uploaded GLBs, floor plans and PDFs
}
