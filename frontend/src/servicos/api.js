import { diagnostico } from '../suporte/dados.mjs';
// Em desenvolvimento, o Vite encaminha /api ao backend. Também funciona pelo IP do notebook no celular.
const API_URL = ''; // Mesma origem: proxy /api do Vite.

export async function apiRequest(path, options = {}) {
  const { token, ...fetchOptions } = options;
  let response;
  function falha(mensagem) {
    const erro = new Error(mensagem);
    erro.diagnostico = diagnostico(path, fetchOptions.method, response);
    return erro;
  }

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...fetchOptions,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
      body: fetchOptions.body === undefined ? undefined : JSON.stringify(fetchOptions.body),
    });
  } catch {
    throw falha('Não foi possível conectar à API. Confira se o backend está iniciado.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw falha('A API respondeu em um formato inesperado.');
  }
  if (!response.ok) {
    const erro = falha(data?.erro || 'Não foi possível concluir a solicitação.');
    erro.status = response.status;
    erro.codigo = data?.codigo;
    if(response.status===401&&token){window.dispatchEvent(new CustomEvent('cuidar:sessao-expirada',{detail:{token}}));}
    throw erro;
  }
  return data;
}
