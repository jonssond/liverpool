const API_BASE_URL = '/api';

export interface ChatResponse {
  messageId: string;
  message: string;
  suggestedVinyls: Array<{
    id: string;
    title: string;
    artist: string;
    genre: string;
    year: number;
    price: number;
    stock: number;
    coverUrl: string;
  }>;
  estimatedTokens: number;
}

export async function sendChatMessage(customerId: string, message: string): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, message }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Erro ao enviar mensagem');
  }

  return response.json();
}

export async function rateChatMessage(
  customerId: string,
  messageId: string,
  rating: 'helpful' | 'not_helpful'
): Promise<{ success: boolean }> {
  const response = await fetch(`${API_BASE_URL}/chat/${messageId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, rating }),
  });

  if (!response.ok) {
    throw new Error('Erro ao registrar feedback');
  }

  return response.json();
}

export async function fetchVinyls() {
  const response = await fetch(`${API_BASE_URL}/vinyls`);
  if (!response.ok) throw new Error('Erro ao buscar catálogo');
  return response.json();
}
