import type { AuthResponse, User } from '../types/auth';
import type { Project } from '../types/project';
import type { Deployment, Message } from '../types/deployment';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const getHeaders = (isMultipart = false) => {
  const token = localStorage.getItem('accessToken');
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
};

const handleResponse = async (res: Response) => {
  if (res.status === 401) {
    localStorage.clear();
    // Redirecting to login route
    window.location.hash = '#/auth';
    throw new Error('Session expired. Please log in again.');
  }

  let data;
  const contentType = res.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = await res.text();
  }

  if (!res.ok) {
    const errorMsg = data && typeof data === 'object' ? data.message : data;
    throw new Error(Array.isArray(errorMsg) ? errorMsg.join(', ') : errorMsg || 'An error occurred');
  }

  return data;
};

export const api = {
  get: async <T>(url: string): Promise<T> => {
    const res = await fetch(`${API_BASE_URL}${url}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  post: async <T>(url: string, body?: any, isMultipart = false): Promise<T> => {
    const res = await fetch(`${API_BASE_URL}${url}`, {
      method: 'POST',
      headers: getHeaders(isMultipart),
      body: isMultipart ? body : JSON.stringify(body),
    });
    return handleResponse(res);
  },

  patch: async <T>(url: string, body?: any): Promise<T> => {
    const res = await fetch(`${API_BASE_URL}${url}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    return handleResponse(res);
  },

  delete: async <T>(url: string): Promise<T> => {
    const res = await fetch(`${API_BASE_URL}${url}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};

export const authApi = {
  login: (payload: any): Promise<AuthResponse> => api.post('/auth/login', payload),
  signup: (payload: any): Promise<AuthResponse> => api.post('/auth/signup', payload),
  logout: (): Promise<void> => api.post('/auth/logout'),
};

export const projectApi = {
  getAll: (): Promise<Project[]> => api.get('/projects'),
  getById: (id: string): Promise<Project> => api.get(`/projects/${id}`),
  create: (formData: FormData): Promise<Project> => api.post('/projects', formData, true),
  update: (id: string, payload: any): Promise<Project> => api.patch(`/projects/${id}`, payload),
  delete: (id: string): Promise<void> => api.delete(`/projects/${id}`),
};

export const deploymentApi = {
  create: (projectId: string, commitHash = 'latest'): Promise<Deployment> => 
    api.post('/deployments', { projectId, commitHash }),
  getById: (id: string): Promise<Deployment> => api.get(`/deployments/${id}`),
  getChat: (id: string): Promise<Message[]> => api.get(`/deployments/${id}/chat`),
  sendChatMessage: (id: string, formData: FormData): Promise<void> => 
    api.post(`/deployments/${id}/chat`, formData, true),
};
