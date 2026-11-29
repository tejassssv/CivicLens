import { api } from './api.js';

export async function analyzeImage(file) {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await api.post('/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return { data, demo: false };
}
