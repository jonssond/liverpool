import { ChatAIError } from "./types.js";

export const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    tipo: {
      type: "STRING",
      enum: ["RECOMENDACAO", "RECUSA"],
    },
    mensagem: { type: "STRING" },
    indices: {
      type: "ARRAY",
      items: { type: "INTEGER" },
    },
  },
  required: ["tipo", "mensagem", "indices"],
};

export class GeminiClient {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fetchFn: typeof fetch = fetch
  ) {}

  async generate(
    systemInstruction: string,
    userPrompt: string
  ): Promise<{ text: string; tokensUsed: number }> {
    if (!this.apiKey) {
      throw new ChatAIError(
        "Serviço de recomendação indisponível no momento (chave de IA não configurada).",
        503
      );
    }

    try {
      const body = this.buildRequestBody(systemInstruction, userPrompt);
      const response = await this.post(body);
      const text = this.extractText(response);
      const estimatedTokens = this.estimateTokens(text);

      return { text, tokensUsed: estimatedTokens };
    } catch (error: unknown) {
      if (error instanceof ChatAIError) throw error;
      console.error(
        "[Chat] Falha de comunicação com Gemini:",
        error instanceof Error ? error.message : "Erro desconhecido"
      );
      throw new ChatAIError(
        "Não foi possível conectar ao assistente de IA no momento. Tente novamente em instantes.",
        503
      );
    }
  }

  private buildRequestBody(systemInstruction: string, userPrompt: string) {
    return {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        maxOutputTokens: 600,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: GEMINI_RESPONSE_SCHEMA,
      },
    };
  }

  private async post(body: any): Promise<any> {
    const response = await this.fetchFn(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(this.model) +
        ":generateContent?key=" +
        encodeURIComponent(this.apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      console.error("[Chat] Erro da API Gemini:", {
        status: response.status,
        statusText: response.statusText,
      });
      throw new ChatAIError(
        "O assistente de IA está temporariamente indisponível. Tente novamente em instantes.",
        503
      );
    }

    return response.json();
  }

  private extractText(responseJson: any): string {
    return responseJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 2.5) + 100;
  }
}
