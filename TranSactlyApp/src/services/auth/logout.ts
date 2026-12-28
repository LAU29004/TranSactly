import GoogleSignin from './googleAuth';
import { clearToken } from './authStorage';
import { clearUser } from './userStorage';

export const logout = async () => {
  // Invalidate pending imports before waiting for the external identity provider.
  await clearToken();
  await clearUser();
  try {
    await GoogleSignin.signOut();
  } catch {}
};
