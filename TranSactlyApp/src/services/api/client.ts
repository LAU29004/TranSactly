import axios from 'axios';
import { API_BASE_URL } from "../../config/config";
import {
  getToken, sessionGeneration,
} from '../auth/authStorage';

export const apiClient = axios.create({

baseURL: API_BASE_URL,

  timeout: 60000,

  headers: {
    'Content-Type':
      'application/json',
  },
});

apiClient.interceptors.request.use(

  async config => {

    const generation = sessionGeneration();
    const token =
      await getToken();

    if (generation !== sessionGeneration()) throw new Error('Account changed');
    if (token) {

      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },
);