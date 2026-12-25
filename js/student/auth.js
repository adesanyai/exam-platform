// Returns the signed-in student's record, or null.
async function getStudent() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;

  const { data, error } = await db.from("students")
    .select("*").eq("user_id", session.user.id).maybeSingle();
  if (error) throw error;
  return data;
}