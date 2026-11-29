// Em desenvolvimento, o Vite encaminha /api ao backend. Também funciona pelo IP do notebook no celular.
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
  const { token, ...fetchOptions } = options;
  let response;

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
    throw new Error('Não foi possível conectar à API. Confira se o backend está iniciado.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('A API respondeu em um formato inesperado.');
  }
  if (!response.ok) {
    const erro = new Error(data.erro || 'Não foi possível concluir a solicitação.');
    erro.status = response.status;
    erro.codigo = data.codigo;
    if(response.status===401&&token){window.dispatchEvent(new CustomEvent('cuidar:sessao-expirada',{detail:{token}}));}
    throw erro;
  }
  return data;
}
