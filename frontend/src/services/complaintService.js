import {
  createComplaint as submitComplaint,
  getComplaints as fetchComplaints,
  updateComplaintStatus as patchComplaintStatus,
} from './api.js';

export async function getComplaints(filters) {
  const result = await fetchComplaints(filters);
  return { items: result.complaints, demo: result.mode === 'mock' };
}

export async function createComplaint(payload) {
  const result = await submitComplaint(payload);
  return result.complaint;
}

export async function updateComplaintStatus(id, status, adminKey) {
  const result = await patchComplaintStatus(id, status, adminKey);
  return result.complaint;
}
