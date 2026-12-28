import EncryptedStorage from 'react-native-encrypted-storage';

const TOKEN_KEY = 'jwt_token';

let generation = 0;
export const sessionGeneration = () => generation;

export const saveToken = async (token: string) => {
  generation++;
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
  if (await EncryptedStorage.getItem(TOKEN_KEY)) {
    await EncryptedStorage.removeItem(TOKEN_KEY);
  }
};
