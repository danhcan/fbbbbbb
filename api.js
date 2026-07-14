// CSKH AI — API Configuration
const API_BASE = 'https://cskh-backend-production.up.railway.app';

// Helper: fetch with error handling
async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error(`API error [${path}]:`, err);
    return null;
  }
}

// API methods
const api = {
  // Health
  health: () => apiFetch('/health'),

  // Customers
  getCustomers: (params = '') => apiFetch(`/api/customers${params ? '?' + params : ''}`),
  getCustomer: (id) => apiFetch(`/api/customers/${id}`),
  createCustomer: (data) => apiFetch('/api/customers', { method: 'POST', body: JSON.stringify(data) }),

  // Conversations
  getConversations: (params = '') => apiFetch(`/api/conversations${params ? '?' + params : ''}`),
  getConversation: (id) => apiFetch(`/api/conversations/${id}`),
  createConversation: (data) => apiFetch('/api/conversations', { method: 'POST', body: JSON.stringify(data) }),
  updateConversation: (id, data) => apiFetch(`/api/conversations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Messages
  getMessages: (conversationId) => apiFetch(`/api/messages/${conversationId}`),
  sendMessage: (data) => apiFetch('/api/messages', { method: 'POST', body: JSON.stringify(data) }),

  // Fanpages
  getFanpages: () => apiFetch('/api/fanpages'),
  createFanpage: (data) => apiFetch('/api/fanpages', { method: 'POST', body: JSON.stringify(data) }),

  // Knowledge Base
  getKB: (params = '') => apiFetch(`/api/kb${params ? '?' + params : ''}`),
  createKB: (data) => apiFetch('/api/kb', { method: 'POST', body: JSON.stringify(data) }),

  // AI
  getAIRules: () => apiFetch('/api/ai/rules'),
  createAIRule: (data) => apiFetch('/api/ai/rules', { method: 'POST', body: JSON.stringify(data) }),
  analyzeMessage: (data) => apiFetch('/api/ai/analyze', { method: 'POST', body: JSON.stringify(data) }),
  suggestReply: (data) => apiFetch('/api/ai/suggest', { method: 'POST', body: JSON.stringify(data) }),

  // Reports
  getDashboard: () => apiFetch('/api/reports/dashboard'),
  getAgentPerformance: () => apiFetch('/api/reports/agents'),

  // Webhook
  getWebhookLogs: () => apiFetch('/api/webhook/logs'),
};
