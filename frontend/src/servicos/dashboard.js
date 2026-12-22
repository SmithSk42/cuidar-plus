import { apiRequest } from './api.js';
export const obterDashboard = (token, periodo) => apiRequest(`/api/dashboard?periodo=${encodeURIComponent(periodo)}`, {token});

export const obterContatosAlerta = (token, id) => apiRequest(`/api/dashboard/alertas/${encodeURIComponent(id)}/contatos`, {token});
