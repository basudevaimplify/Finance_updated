import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Send, 
  Bot, 
  User, 
  MessageSquare,
  FileText,
  BarChart3,
  Loader2,
  Info
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/auth";
import PageLayout from "@/components/layout/PageLayout";

interface ChatMessage {
  id: string;
  type: 'user' | 'agent';
  content: string;
  timestamp: Date;
  agentName?: string;
}

interface DocumentAnalysis {
  summary: string;
  keyMetrics: Array<{ label: string; value: string; trend?: string }>;
  insights: string[];
  recommendations: string[];
  risks: string[];
}

export default function AgentChatNew() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const { toast } = useToast();
  const { user } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch quick insights from real uploaded documents
  const { data: insights } = useQuery({
    queryKey: ['/api/chat/insights'],
    enabled: !!user,
  });

  // Fetch comprehensive document analysis
  const { data: analysis, isLoading: analysisLoading } = useQuery({
    queryKey: ['/api/chat/analysis'],
    enabled: !!user,
  });

  // Send chat message to OpenAI
  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest('/api/chat/message', {
        method: 'POST',
        body: JSON.stringify({ 
          message, 
          chatHistory: messages.slice(-5)
        })
      });
      return response;
    },
    onSuccess: (data) => {
      const agentMessage: ChatMessage = {
        id: `msg_${Date.now()}_agent`,
        type: 'agent',
        content: data.response,
        timestamp: new Date(),
        agentName: data.agentName || 'QRT Closure Agent'
      };
      setMessages(prev => [...prev, agentMessage]);
    },
    onError: () => {
      toast({
        title: "Chat Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive"
      });
    }
  });

  const sendMessage = async () => {
    if (!input.trim() || sendMessageMutation.isPending) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}_user`,
      type: 'user',
      content: input.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    
    await sendMessageMutation.mutateAsync(input.trim());
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const quickActions = [
    "What can you tell me about my financial documents?",
    "Analyze my cash flow patterns",
    "What are the key financial insights?",
    "Show me potential compliance risks",
    "How is my financial health?"
  ];

  return (
    <PageLayout>
      <div className="flex h-[calc(100vh-12rem)] gap-6">
        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col">
          <Card className="flex-1 flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Agent Chat
                  </CardTitle>
                  <CardDescription>
                    Chat with AI agents to automate your quarterly closure process
                  </CardDescription>
                </div>
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                  <Bot className="h-3 w-3 mr-1" />
                  Online
                </Badge>
              </div>
            </CardHeader>
            
            <CardContent className="flex-1 flex flex-col p-0">
              {/* Messages Area */}
              <ScrollArea className="flex-1 px-6">
                <div className="space-y-4 py-4">
                  {messages.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p className="text-lg font-medium mb-2">Welcome to QRT Closure Agent</p>
                      <p>I can help you analyze your financial documents and automate quarterly closure processes.</p>
                    </div>
                  )}
                  
                  {messages.map((message) => (
                    <div key={message.id} className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`flex gap-3 max-w-[80%] ${message.type === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className={message.type === 'user' ? 'bg-blue-100' : 'bg-green-100'}>
                            {message.type === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                          </AvatarFallback>
                        </Avatar>
                        <div className={`rounded-lg p-3 ${
                          message.type === 'user' 
                            ? 'bg-blue-500 text-white' 
                            : 'bg-muted'
                        }`}>
                          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                          {message.agentName && (
                            <p className="text-xs mt-1 opacity-70">{message.agentName}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {sendMessageMutation.isPending && (
                    <div className="flex justify-start">
                      <div className="flex gap-3 max-w-[80%]">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-green-100">
                            <Bot className="h-4 w-4" />
                          </AvatarFallback>
                        </Avatar>
                        <div className="rounded-lg p-3 bg-muted">
                          <div className="flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <p className="text-sm">Analyzing your documents...</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              {/* Quick Actions */}
              {messages.length === 0 && (
                <div className="px-6 py-3 border-t">
                  <p className="text-sm font-medium mb-2">Quick Actions:</p>
                  <div className="flex flex-wrap gap-2">
                    {quickActions.map((action, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        size="sm"
                        className="text-xs"
                        onClick={() => setInput(action)}
                      >
                        {action}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* Input Area */}
              <div className="p-6 border-t">
                <div className="flex gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask anything about your financial documents..."
                    disabled={sendMessageMutation.isPending}
                    className="flex-1"
                  />
                  <Button 
                    onClick={sendMessage}
                    disabled={!input.trim() || sendMessageMutation.isPending}
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Analysis Sidebar */}
        <div className="w-80 space-y-4">
          {/* Quick Insights */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4" />
                Quick Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {insights?.insights ? (
                insights.insights.map((insight: string, index: number) => (
                  <div key={index} className="text-sm p-2 bg-blue-50 rounded text-blue-800">
                    {insight}
                  </div>
                ))
              ) : (
                <div className="text-sm text-muted-foreground">
                  Loading insights from your documents...
                </div>
              )}
            </CardContent>
          </Card>

          {/* Document Analysis */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analysisLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing documents...
                </div>
              ) : analysis ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium mb-1">Summary</p>
                    <p className="text-xs text-muted-foreground">{analysis.summary}</p>
                  </div>
                  
                  {analysis.keyMetrics && analysis.keyMetrics.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2">Key Metrics</p>
                      <div className="space-y-1">
                        {analysis.keyMetrics.map((metric: any, index: number) => (
                          <div key={index} className="flex justify-between text-xs">
                            <span>{metric.label}</span>
                            <span className="font-medium">{metric.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {analysis.recommendations && analysis.recommendations.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-1">Recommendations</p>
                      <ul className="text-xs text-muted-foreground space-y-1">
                        {analysis.recommendations.slice(0, 3).map((rec: string, index: number) => (
                          <li key={index} className="flex items-start gap-1">
                            <span className="text-blue-500 mt-0.5">•</span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  Upload documents to see analysis
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageLayout>
  );
}