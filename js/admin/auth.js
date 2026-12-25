// Returns the signed-in admin's user object, or null.
async function getAdminUser() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;

  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (error) throw error;

  return isAdmin ? session.user : null;
}