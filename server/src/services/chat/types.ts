export interface GeminiStructuredOutput {
  tipo: "RECOMENDACAO" | "RECUSA";
  mensagem: string;
  indices: number[];
}

export interface ChatResponse {
  messageId: string;
  message: string;
  suggestedVinylIds: string[];
  estimatedTokens: number;
}

export class ChatAIError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 503
  ) {
    super(message);
    this.name = "ChatAIError";
  }
}

export const STANDARD_REFUSAL_MESSAGE =
  "Desculpe, sou o assistente da Liverpool Discos e posso ajudar apenas com recomendações e dúvidas sobre os discos de vinil (LPs) do nosso catálogo. Que estilo musical ou artista em vinil você procura hoje?";
