import EncryptedStorage from 'react-native-encrypted-storage';

const REFRESH_KEY = 'jwt_refresh';
const TOKEN_KEY = 'jwt_token';

let generation = 0;
export const sessionGeneration = () => generation;

export const saveToken = async (token: string, refresh?: string) => {
  generation++;
  if (refresh) await EncryptedStorage.setItem(REFRESH_KEY, refresh);
  await EncryptedStorage.setItem(TOKEN_KEY, token);
};

export const getToken = async () => {
  try {

    return await EncryptedStorage.getItem(
      TOKEN_KEY,
    );

  } catch (error) {

    return null;
  }
};

export const clearToken = async () => {
  generation++;
  if (await EncryptedStorage.getItem(REFRESH_KEY)) await EncryptedStorage.removeItem(REFRESH_KEY);
  if (await EncryptedStorage.getItem(TOKEN_KEY)) {
    await EncryptedStorage.removeItem(TOKEN_KEY);
  }
};

export const refreshToken = () => EncryptedStorage.getItem(REFRESH_KEY);
export async function renewAccess(token:string, expected:number) {
 if(!token || expected!==generation)throw new Error('Session changed');
 await EncryptedStorage.setItem(TOKEN_KEY,token);
}
