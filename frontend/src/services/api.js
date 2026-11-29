import axios from 'axios';
import { mockComplaints } from './mockData.js';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 8000 });

const CATEGORY_TO_ISSUE_TYPE = {
  pothole: 'Pothole',
  road_damage: 'Road Damage',
  garbage: 'Garbage',
  garbage_accumulation: 'Garbage Accumulation',
  water_leakage: 'Water Leakage',
  drainage_blockage: 'Drainage Blockage',
  streetlight: 'Broken Streetlight',
  damaged_infrastructure: 'Damaged Infrastructure',
  open_manhole: 'Open Manhole',
  other: 'Other',
};

const ISSUE_TYPE_TO_CATEGORY = {
  pothole: 'pothole',
  'road damage': 'road_damage',
  garbage: 'garbage',
  'garbage accumulation': 'garbage',
  'water leakage': 'water_leakage',
  'drainage blockage': 'drainage_blockage',
  'broken streetlight': 'streetlight',
  'streetlight failure': 'streetlight',
  'damaged infrastructure': 'damaged_infrastructure',
  'open manhole': 'open_manhole',
  other: 'other',
};

const STORAGE_KEY = 'civiclens_mock_complaints';

function isFormData(value) {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

export function issueTypeForCategory(category) {
  if (typeof category !== 'string') return undefined;
  const normalized = category.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return CATEGORY_TO_ISSUE_TYPE[normalized] || category.trim();
}

export function categoryForIssueType(issueType) {
  if (typeof issueType !== 'string') return 'other';
  return ISSUE_TYPE_TO_CATEGORY[issueType.trim().toLowerCase()] || 'other';
}

export function severityLabel(severity) {
  if (typeof severity === 'number' || (typeof severity === 'string' && severity.trim() !== '' && !Number.isNaN(Number(severity)))) {
    const level = Number(severity);
    if (level <= 2) return 'Low';
    if (level === 3) return 'Medium';
    if (level >= 4) return 'High';
  }
  if (typeof severity === 'string') {
    const normalized = severity.trim().toLowerCase();
    if (normalized === 'low') return 'Low';
    if (normalized === 'medium') return 'Medium';
    if (normalized === 'high') return 'High';
  }
  return 'Unknown';
}

export function severityLevel(severity) {
  if (typeof severity === 'number') return Math.max(1, Math.min(5, severity));
  switch (severityLabel(severity)) {
    case 'Low': return 2;
    case 'Medium': return 3;
    case 'High': return 4;
    default: return 3;
  }
}

export function normalizeComplaint(record) {
  const issueType = record.issue_type || issueTypeForCategory(record.category) || 'Other';
  const possibleDuplicates = Array.isArray(record.possible_duplicates)
    ? record.possible_duplicates
    : [];
  return {
    ...record,
    issue_type: issueType,
    category: categoryForIssueType(issueType),
    severity: severityLabel(record.severity),
    status: record.status === 'Assigned' ? 'Acknowledged' : record.status,
    priority_score: Number(record.priority_score) || 0,
    duplicate_count: Number(record.duplicate_count ?? possibleDuplicates.length) || 0,
    possible_duplicates: possibleDuplicates,
  };
}

function loadMockComplaints() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed.map(normalizeComplaint);
    }
  } catch {
    // Local storage can be unavailable in privacy-restricted browser contexts.
  }
  return mockComplaints.map(normalizeComplaint);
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

function sortComplaints(complaints, sortBy) {
  return [...complaints].sort((a, b) => sortBy === 'newest'
    ? new Date(b.created_at) - new Date(a.created_at)
    : b.priority_score - a.priority_score
  );
}

function getMockComplaints(filters) {
  let complaints = [...mockComplaintsStore];
  if (filters.status && filters.status !== 'All') {
    complaints = complaints.filter((item) => item.status === filters.status);
  }
  if (filters.category && filters.category !== 'All') {
    complaints = complaints.filter((item) => item.category === filters.category);
  }
  return { complaints: sortComplaints(complaints, filters.sortBy), mode: 'mock' };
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
      formData.append('image', file);
      const { data } = await api.post('/analyze', formData);
      return {
        ...data,
        category: categoryForIssueType(data.issue_type),
        severity: severityLevel(data.severity),
        mode: 'live',
      };
    } catch (error) {
      if (!isNetworkFailure(error)) throw error;
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return {
    issue_type: 'Pothole',
    category: 'pothole',
    description: 'Potential road surface damage detected in the uploaded infrastructure image. Verify the location and road hazard before assignment.',
    severity: 4,
    confidence: 0.92,
    ai_fallback: true,
    mode: 'mock',
  };
}

export async function getComplaints(filters = {}) {
  const params = { limit: 100 };
  if (filters.status && filters.status !== 'All') params.status = filters.status;

  try {
    const { data } = await api.get('/complaints', { params });
    if (!Array.isArray(data?.items)) {
      throw new Error('Backend returned an invalid complaints response.');
    }
    let complaints = data.items.map(normalizeComplaint);
    if (filters.category && filters.category !== 'All') {
      complaints = complaints.filter((item) => item.category === filters.category);
    }
    return { complaints: sortComplaints(complaints, filters.sortBy), mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    return getMockComplaints(filters);
  }
}

function requestPayload(payload) {
  if (isFormData(payload)) return payload;
  return {
    issue_type: payload.issue_type || issueTypeForCategory(payload.category),
    description: payload.description,
    latitude: Number(payload.latitude),
    longitude: Number(payload.longitude),
    severity: severityLabel(payload.severity),
    confidence: Number(payload.confidence) || 0,
    safety_risk: Number(payload.safety_risk) || 0,
  };
}

function mockComplaintFromPayload(payload) {
  const value = (key) => isFormData(payload) ? payload.get(key) : payload[key];
  const issueType = value('issue_type') || issueTypeForCategory(value('category')) || 'Other';
  const category = categoryForIssueType(issueType);
  const nearby = mockComplaintsStore.find((item) =>
    Math.abs(item.latitude - Number(value('latitude'))) < 0.004 &&
    Math.abs(item.longitude - Number(value('longitude'))) < 0.004 &&
    item.category === category
  );
  const image = isFormData(payload) ? payload.get('image') : null;
  const imageUrl = image && typeof URL !== 'undefined' && URL.createObjectURL
    ? URL.createObjectURL(image)
    : null;
  const id = globalThis.crypto?.randomUUID
    ? `clp-${globalThis.crypto.randomUUID().slice(0, 8)}`
    : `clp-${Date.now()}`;
  const severity = severityLabel(value('severity'));
  const complaint = normalizeComplaint({
    id,
    issue_type: issueType,
    description: String(value('description') || ''),
    severity,
    confidence: Number(value('confidence')) || 0,
    priority_score: severityLevel(severity) * 14,
    duplicate_count: nearby ? 1 : 0,
    possible_duplicates: nearby ? [nearby.id] : [],
    latitude: Number(value('latitude')),
    longitude: Number(value('longitude')),
    image_url: imageUrl,
    status: 'Submitted',
    created_at: new Date().toISOString(),
  });
  mockComplaintsStore = [complaint, ...mockComplaintsStore];
  saveMockComplaints();
  return {
    complaint,
    duplicate_detected: complaint.possible_duplicates.length > 0,
    mode: 'mock',
  };
}

export async function createComplaint(payload) {
  try {
    const { data } = await api.post('/complaints', requestPayload(payload));
    const complaint = normalizeComplaint(data);
    return {
      complaint,
      duplicate_detected: complaint.possible_duplicates.length > 0,
      mode: 'live',
    };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    return mockComplaintFromPayload(payload);
  }
}

export async function updateComplaintStatus(id, status, adminKey) {
  try {
    const { data } = await api.patch(
      `/complaints/${id}`,
      { status },
      { headers: adminKey ? { 'X-Admin-Key': adminKey } : {} }
    );
    return { complaint: normalizeComplaint(data), mode: 'live' };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
  }
  mockComplaintsStore = mockComplaintsStore.map((item) =>
    item.id === id ? { ...item, status } : item
  );
  saveMockComplaints();
  return {
    complaint: mockComplaintsStore.find((item) => item.id === id),
    mode: 'mock',
  };
}
