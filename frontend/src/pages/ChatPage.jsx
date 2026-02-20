import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Send, Bot, User, Loader, Sparkles, Zap } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent } from '../components/ui/card';

export default function ChatPage() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setLoading(true);

    try {
      const response = await api.post('/chat/message', {
        message: currentInput,
        model,
        conversationId
      });

      if (response.data.success) {
        setConversationId(response.data.conversationId);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: response.data.message.content,
          timestamp: new Date(),
          model: response.data.message.actualModelUsed || model
        }]);

        if (response.data.warning) {
          toast.warning(response.data.warning.message);
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Error al enviar mensaje');
      setMessages(prev => prev.slice(0, -1)); // Remove user message on error
    } finally {
      setLoading(false);
    }
  };

  const modelOptions = [
    { value: 'auto', label: t('chat.auto'), icon: Zap, description: t('chat.autoDesc') },
    { value: 'chatgpt', label: t('chat.chatgpt'), icon: Sparkles, description: t('chat.chatgptDesc') },
    { value: 'gemini', label: t('chat.gemini'), icon: Bot, description: t('chat.geminiDesc') },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] max-w-6xl mx-auto">
      {/* Model Selector */}
      <div className="mb-6">
        <label className="block text-sm font-semibold text-foreground mb-3">
          {t('chat.modelSelector')}
        </label>
        <div className="flex flex-wrap gap-3">
          {modelOptions.map((option) => {
            const Icon = option.icon;
            const isSelected = model === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                variant={isSelected ? 'default' : 'outline'}
                onClick={() => setModel(option.value)}
                className={`flex items-center gap-2 px-5 py-3 rounded-xl font-semibold transition-all duration-200 ${isSelected ? 'scale-105' : ''}`}
              >
                <Icon size={18} />
                <span>{option.label}</span>
                {option.description && (
                  <span className={`text-xs px-2 py-0.5 rounded-full ${isSelected ? 'bg-primary-foreground/20' : 'bg-muted'}`}>
                    {option.description}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Messages Container */}
      <Card className="flex-1 overflow-y-auto custom-scrollbar mb-6 flex flex-col">
        <CardContent className="p-6 flex-1 flex flex-col bg-gradient-to-b from-card to-muted/20">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mb-6">
                <Bot className="w-10 h-10 text-primary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">
                {t('chat.empty.title')}
              </h3>
              <p className="text-muted-foreground max-w-md">
                {t('chat.empty.description')}
              </p>
            </div>
          )}
          
          <div className="space-y-6">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-3xl flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-md ${
                      msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                  </div>
                  <div
                    className={`rounded-2xl p-4 shadow-sm ${
                      msg.role === 'user' ? 'chat-bubble-user text-foreground' : 'chat-bubble-assistant'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-code:text-primary prose-pre:bg-muted">
                        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    )}
                    {msg.model && (
                      <div className={`mt-3 pt-3 border-t ${msg.role === 'user' ? 'border-primary/20' : 'border-border'}`}>
                        <p className={`text-xs flex items-center gap-2 ${msg.role === 'user' ? 'text-foreground/80' : 'text-muted-foreground'}`}>
                          <Sparkles size={12} />
                          {t('chat.modelLabel')}: {msg.model === 'auto' ? t('chat.autoModel') : msg.model}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="flex gap-3">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shadow-md">
                    <Bot size={20} className="text-muted-foreground" />
                  </div>
                  <div className="chat-bubble-assistant rounded-2xl p-4">
                    <div className="flex items-center gap-2">
                      <Loader className="w-5 h-5 animate-spin text-primary" />
                      <span className="text-sm text-muted-foreground">{t('chat.thinking')}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div ref={messagesEndRef} />
        </CardContent>
      </Card>

      {/* Input Form */}
      <Card className="shadow-lg">
        <CardContent className="p-4">
          <form onSubmit={handleSend}>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('chat.inputPlaceholder')}
                  className="pr-12"
                  disabled={loading}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {t('chat.inputHint')}
                </div>
              </div>
              <Button type="submit" disabled={loading || !input.trim()} className="px-6 min-w-[60px]">
                {loading ? <Loader className="w-5 h-5 animate-spin" /> : <Send size={20} />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {t('chat.inputDisclaimer')}
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
