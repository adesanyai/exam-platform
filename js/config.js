// Replace both values with your own (Supabase: Project Settings > API Keys).
// The publishable key is safe in frontend code. NEVER put a secret or service_role key here.
const SUPABASE_URL = "https://oximmzppxwdvrmmmouul.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_N1bdK7t7Q2__ol3Wzc1fPA_PVLtKxUr";

// if you want a subject to start again at Q1, first delete all its test questions, then run this:
// update public.subjects set last_question_no = 0
// where id not in (select subject_id from public.questions);