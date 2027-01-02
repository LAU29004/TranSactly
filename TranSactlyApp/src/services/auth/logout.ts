import GoogleSignin from './googleAuth';
import { clearToken } from './authStorage';
import { clearUser } from './userStorage';

export const logout = async () => {
  // Unbind with the current access token before clearing authentication.
  try {
    const {disablePush}=require('../push') as typeof import('../push');
    await disablePush();
  } catch { /* Offline sign-out must still complete. */ }
  await clearToken();
  await clearUser();
  try {
    await GoogleSignin.signOut();
  } catch {}
};
