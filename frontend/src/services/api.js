import axios from 'axios';
import { mockComplaints } from './mockData.js';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 8000 });

const STORAGE_KEY = 'civiclens_mock_complaints';

function loadMockComplaints() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Local storage can be unavailable in privacy-restricted browser contexts.
  }
  return mockComplaints.map((item) => ({ ...item }));
}

let mockComplaintsStore = loadMockComplaints();

function saveMockComplaints() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockComplaintsStore));
  } catch {
    // In-memory mock state remains available for the current session.
  }
}

function isNetworkFailure(error) {
  return !error.response || error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED';
}

export async function getHealth() {
  try {
    await api.get('/health');
    return { mode: 'live', status: 'healthy' };
  } catch (error) {
    if (isNetworkFailure(error)) return { mode: 'mock', status: 'demo' };
    throw error;
  }
}

export async function analyzeImage(file) {
  if (file) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/api/analyze', formData);
      return { ...data, mode: 'live' };
    } catch (error) {
      if (!isNetworkFailure(error)) throw error;
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return {
    category: 'pothole',
    description: 'Potential road surface damage detected in the uploaded infrastructure image. Verify the location and road hazard before assignment.',
    severity: 4,
    confidence: 0.92,
    ai_fallback: true,
    mode: 'mock',
  };
}

export async function uploadImage(file) {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const { data } = await api.post('/api/upload', formData);
    return { ...data, mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
  }
  if (file) {
    return { image_url: URL.createObjectURL(file), mode: 'mock' };
  }
  return { image_url: '', mode: 'mock' };
}

export async function getComplaints(filters = {}) {
  const params = {
    status: filters.status || '',
    category: filters.category || '',
    sort_by: filters.sortBy || 'priority',
  };
  try {
    const { data } = await api.get('/api/complaints', { params });
    return { complaints: Array.isArray(data) ? data : data.complaints || [], mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
  }

  let complaints = [...mockComplaintsStore];
  if (filters.status && filters.status !== 'All') complaints = complaints.filter((item) => item.status === filters.status);
  if (filters.category && filters.category !== 'All') complaints = complaints.filter((item) => item.category === filters.category);
  if (filters.sortBy === 'newest') {
    complaints.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  } else {
    complaints.sort((a, b) => b.priority_score - a.priority_score);
  }
  return { complaints, mode: 'mock' };
}

export async function createComplaint(payload) {
  try {
    const { data } = await api.post('/api/complaints', payload);
    return { ...data, mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
  }

  await new Promise((resolve) => setTimeout(resolve, 700));
  const nearby = mockComplaintsStore.find((item) =>
    Math.abs(item.latitude - payload.latitude) < 0.004 &&
    Math.abs(item.longitude - payload.longitude) < 0.004 &&
    item.category === payload.category
  );
  const complaint = {
    id: `clp-${crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now()}`,
    category: payload.category,
    description: payload.description,
    severity: payload.severity,
    priority_score: nearby ? Math.min(100, payload.priority_score + 18) : payload.priority_score,
    priority_label: payload.priority_score >= 80 ? 'Critical' : payload.priority_score >= 60 ? 'High' : payload.priority_score >= 40 ? 'Medium' : 'Low',
    duplicate_count: nearby ? (nearby.duplicate_count || 0) + 1 : 0,
    latitude: payload.latitude,
    longitude: payload.longitude,
    image_url: payload.image_url,
    status: 'Submitted',
    created_at: new Date().toISOString(),
  };
  if (nearby) {
    nearby.duplicate_count = (nearby.duplicate_count || 0) + 1;
    nearby.priority_score = complaint.priority_score;
  }
  mockComplaintsStore = [complaint, ...mockComplaintsStore];
  saveMockComplaints();
  return { duplicate_detected: Boolean(nearby), complaint, mode: 'mock' };
}

export async function updateComplaintStatus(id, status) {
  try {
    const { data } = await api.patch(`/api/complaints/${id}/status`, { status });
    return { complaint: data.complaint || data, mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
  }
  mockComplaintsStore = mockComplaintsStore.map((item) => item.id === id ? { ...item, status } : item);
  saveMockComplaints();
  return { complaint: mockComplaintsStore.find((item) => item.id === id), mode: 'mock' };
}
