import { api } from './api.js';

const demoComplaints = [
  { id: 'CL-1048', issue_type: 'Pothole', description: 'Large pothole affecting the western traffic lane.', latitude: 28.6139, longitude: 77.2090, severity: 'High', status: 'In Progress', confidence: 0.92, created_at: '2026-11-28T09:42:00Z', location: 'Janpath, Central Delhi' },
  { id: 'CL-1047', issue_type: 'Garbage', description: 'Waste accumulation near a pedestrian crossing.', latitude: 28.6328, longitude: 77.2197, severity: 'Medium', status: 'Assigned', confidence: 0.88, created_at: '2026-11-28T08:18:00Z', location: 'Chandni Chowk' },
  { id: 'CL-1046', issue_type: 'Damaged Streetlight', description: 'Streetlight remains unlit after dusk.', latitude: 28.6280, longitude: 77.2300, severity: 'Medium', status: 'Submitted', confidence: 0.81, created_at: '2026-11-27T21:10:00Z', location: 'Rajpur Road' },
  { id: 'CL-1045', issue_type: 'Water Leakage', description: 'Continuous water flow beside a public footpath.', latitude: 28.6129, longitude: 77.2295, severity: 'High', status: 'Resolved', confidence: 0.95, created_at: '2026-11-27T16:35:00Z', location: 'Lodi Colony' },
  { id: 'CL-1044', issue_type: 'Damaged Infrastructure', description: 'Guardrail section damaged near a junction.', latitude: 28.6210, longitude: 77.1980, severity: 'Low', status: 'Resolved', confidence: 0.76, created_at: '2026-11-26T13:20:00Z', location: 'Shankar Road' },
];

export async function getComplaints() {
  try {
    const { data } = await api.get('/complaints');
    const items = Array.isArray(data) ? data : data?.complaints;
    if (!Array.isArray(items)) throw new Error('Invalid complaints response');
    return { items, demo: false };
  } catch {
    return { items: demoComplaints, demo: true };
  }
}

export async function createComplaint(formData) {
  const { data } = await api.post('/complaints', formData, {
    headers: formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
  });
  return data;
}

export async function updateComplaintStatus(id, status) {
  const { data } = await api.patch(`/complaints/${id}`, { status });
  return data;
}
