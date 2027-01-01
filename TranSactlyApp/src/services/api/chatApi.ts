import { apiClient } from './client';

export const fetchAIInsight = async (
  query: string, thread_id?: string,
) => {

  const response =
    await apiClient.post(

      '/api/v1/chat-insights',

      {
        query, thread_id,
      },
    );

  return response.data;
};

export const getHistory = async () => (await apiClient.get('/api/v1/chat-history')).data.messages;
export const deleteThread = async (id:string) => apiClient.delete('/api/v1/chat-threads/'+encodeURIComponent(id));
