const DEV_API = "http://10.0.2.2:8000";
const PROD_API = "https://centfluence-backend.onrender.com";
export const GOOGLE_WEB_CLIENT_ID = '487713976249-32ass0tj29j646afrof4lkjtdu21jvt3.apps.googleusercontent.com';
// Opt in locally only for a debug build.
const useLocalApi = false;
export const API_BASE_URL = __DEV__ && useLocalApi ? DEV_API : PROD_API;
if (!__DEV__ && !API_BASE_URL.startsWith('https://')) {
  throw new Error('Release API must use HTTPS');
}
