import OpenAI from "openai";
import { storage } from "./storage.js";

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

export interface ChatMessage {
  id: string;
  type: 'user' | 'agent' | 'system';
  content: string;
  timestamp: Date;
  agentName?: string;
}

export interface DocumentAnalysis {
  summary: string;
  keyMetrics: Array<{ label: string; value: string; trend?: string }>;
  insights: string[];
  recommendations: string[];
  risks: string[];
}

export class FinancialAgentService {
  
  async analyzeDocuments(tenantId: string): Promise<DocumentAnalysis> {
    try {
      const documents = await storage.getDocumentsByTenant(tenantId);
      
      if (documents.length === 0) {
        return {
          summary: "No documents available for analysis",
          keyMetrics: [],
          insights: ["Please upload financial documents to begin analysis"],
          recommendations: ["Upload bank statements, balance sheets, P&L statements, and sales registers"],
          risks: []
        };
      }

      // Create a summary of available documents
      const documentSummary = documents.map((doc: any) => ({
        type: doc.documentType,
        name: doc.originalName,
        status: doc.status,
        uploadedAt: doc.createdAt
      }));

      const analysisPrompt = `
You are a financial analysis AI assistant. Analyze the following financial documents and provide comprehensive insights:

Available Documents:
${JSON.stringify(documentSummary, null, 2)}

Based on these ${documents.length} financial documents, provide:
1. A comprehensive summary of the financial position
2. Key financial metrics and indicators
3. Critical insights about the business performance
4. Actionable recommendations for improvement
5. Potential risks or red flags

Respond in JSON format with the following structure:
{
  "summary": "Overall financial analysis summary",
  "keyMetrics": [
    {"label": "Metric Name", "value": "Value", "trend": "positive/negative/stable"}
  ],
  "insights": ["Insight 1", "Insight 2"],
  "recommendations": ["Recommendation 1", "Recommendation 2"],
  "risks": ["Risk 1", "Risk 2"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an expert financial analyst specializing in Indian accounting standards and business analysis."
          },
          {
            role: "user", 
            content: analysisPrompt
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 2000
      });

      const analysisResult = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        summary: analysisResult.summary || "Analysis completed",
        keyMetrics: analysisResult.keyMetrics || [],
        insights: analysisResult.insights || [],
        recommendations: analysisResult.recommendations || [],
        risks: analysisResult.risks || []
      };

    } catch (error) {
      console.error('Document analysis failed:', error);
      return {
        summary: "Analysis failed due to technical error",
        keyMetrics: [],
        insights: [],
        recommendations: ["Please try again or contact support"],
        risks: ["Technical analysis error occurred"]
      };
    }
  }

  async chatWithAgent(message: string, tenantId: string, chatHistory: ChatMessage[] = []): Promise<string> {
    try {
      const documents = await storage.getDocumentsByTenant(tenantId);
      
      // Build context from available documents
      const documentContext = documents.map((doc: any) => ({
        type: doc.documentType,
        name: doc.originalName,
        status: doc.status
      }));

      const systemPrompt = `
You are QRT Closure Agent, an AI assistant specialized in financial document analysis and quarterly closure processes for Indian companies.

Available Financial Documents:
${JSON.stringify(documentContext, null, 2)}

Your capabilities:
- Analyze financial documents (Bank Statements, Balance Sheets, P&L, Sales Registers)
- Provide insights on financial health and performance
- Suggest compliance improvements for Indian accounting standards
- Assist with quarterly closure processes
- Identify potential risks and opportunities

Always base your responses on the actual documents uploaded by the user. Be specific and actionable in your advice.
`;

      const messages = [
        { role: "system" as const, content: systemPrompt },
        ...chatHistory.slice(-5).map(msg => ({
          role: msg.type === 'user' ? 'user' as const : 'assistant' as const,
          content: msg.content
        })),
        { role: "user" as const, content: message }
      ];

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages,
        max_tokens: 1000,
        temperature: 0.7
      });

      return response.choices[0].message.content || "I apologize, but I couldn't process your request at this time.";

    } catch (error) {
      console.error('Chat service failed:', error);
      return "I'm experiencing technical difficulties. Please try again in a moment.";
    }
  }

  async getQuickInsights(tenantId: string): Promise<string[]> {
    try {
      const documents = await storage.getDocumentsByTenant(tenantId);
      
      if (documents.length === 0) {
        return [
          "Upload your financial documents to get started",
          "I can analyze bank statements, balance sheets, P&L statements",
          "Ask me about compliance, financial health, or quarterly closure"
        ];
      }

      const documentTypes = [...new Set(documents.map((d: any) => d.documentType))];
      const insights = [];

      if (documentTypes.includes('bank_statement')) {
        insights.push("Bank statement analysis available - ask about cash flow patterns");
      }
      if (documentTypes.includes('balance_sheet')) {
        insights.push("Balance sheet uploaded - I can analyze financial position");
      }
      if (documentTypes.includes('profit_loss')) {
        insights.push("P&L statement ready - ask about profitability trends");
      }
      if (documentTypes.includes('sales_register')) {
        insights.push("Sales data available - I can analyze revenue patterns");
      }

      insights.push(`Total ${documents.length} documents uploaded and ready for analysis`);
      
      return insights;

    } catch (error) {
      console.error('Quick insights failed:', error);
      return ["Technical error occurred while generating insights"];
    }
  }
}

export const financialAgent = new FinancialAgentService();