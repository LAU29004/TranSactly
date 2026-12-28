import { apiClient } from './client';

export type SanitizedSMSPayload = {
  sanitized_sms: string;
  date: string;
};

export const analyzeSMS = async (
  messages: SanitizedSMSPayload[],
) => {
  const response = await apiClient.post(
    '/api/v1/analyze-sms',
    {
      messages,
    },
  );

  return response.data;
};
