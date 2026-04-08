import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const geminiService = {
  async getMarketAnalysis(portfolio: any[], marketTrends: any[]) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze this stock portfolio and current market trends. Provide 3 concise insights for a beginner trader.
        Portfolio: ${JSON.stringify(portfolio)}
        Market Trends: ${JSON.stringify(marketTrends)}`,
        config: {
          systemInstruction: "You are a professional financial advisor specializing in simplified stock market analysis for beginners. Keep advice practical and low-risk.",
        }
      });
      return response.text;
    } catch (error) {
      console.error("Gemini API Error:", error);
      return "Unable to generate AI insights at this time.";
    }
  }
};
