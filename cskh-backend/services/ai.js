const axios = require('axios');

class AIService {
  constructor() {
    this.provider = process.env.AI_PROVIDER || 'openai';
    this.apiKey = process.env.AI_API_KEY;
    this.model = process.env.AI_MODEL || 'gpt-4';
  }

  async callAI(messages) {
    if (!this.apiKey) {
      return this.fallbackAnalysis(messages[messages.length - 1]?.content || '');
    }

    try {
      if (this.provider === 'openai') {
        const result = await axios.post('https://api.openai.com/v1/chat/completions', {
          model: this.model,
          messages,
          temperature: 0.7,
          max_tokens: 1000
        }, {
          headers: { 'Authorization': `Bearer ${this.apiKey}` }
        });
        return result.data.choices[0].message.content;
      }
    } catch (err) {
      console.error('AI API error:', err.message);
      return null;
    }
  }

  async analyzeMessage(message, history = []) {
    const prompt = `Analyze this customer service message and return JSON:
{
  "sentiment": "positive|neutral|negative",
  "category": "pricing|complaint|feedback|question|technical|order|other",
  "confidence": 0.0-1.0,
  "priority": "low|normal|high|urgent",
  "auto_reply": "a suggested auto-reply if confidence > 0.8, else null",
  "keywords": ["extracted", "keywords"]
}
Message: "${message}"
${history.length ? 'Context: ' + history.map(h => `${h.sender}: ${h.content}`).join('\n') : ''}`;

    const response = await this.callAI([
      { role: 'system', content: 'You are a customer service AI. Always respond with valid JSON only.' },
      { role: 'user', content: prompt }
    ]);

    if (response) {
      try {
        return JSON.parse(response);
      } catch {
        return this.fallbackAnalysis(message);
      }
    }
    return this.fallbackAnalysis(message);
  }

  async getSuggestions(messages, kbArticles = []) {
    const conversationText = messages.map(m => `${m.sender_type}: ${m.content}`).join('\n');
    const kbContext = kbArticles.length
      ? '\nRelevant KB articles:\n' + kbArticles.map(a => `- ${a.title}: ${a.content.substring(0, 200)}`).join('\n')
      : '';

    const prompt = `Based on this customer conversation, suggest 3 reply options (short, medium, detailed).
${kbContext}

Conversation:
${conversationText}

Return JSON array:
[
  { "label": "Short", "text": "brief reply", "tone": "friendly" },
  { "label": "Standard", "text": "normal reply", "tone": "professional" },
  { "label": "Detailed", "text": "comprehensive reply", "tone": "thorough" }
]`;

    const response = await this.callAI([
      { role: 'system', content: 'You are a customer service AI assistant. Return valid JSON only.' },
      { role: 'user', content: prompt }
    ]);

    if (response) {
      try {
        return JSON.parse(response);
      } catch {
        return [
          { label: 'Short', text: 'Cảm ơn bạn đã liên hệ. Chúng tôi sẽ phản hồi sớm nhất có thể.', tone: 'friendly' },
          { label: 'Standard', text: 'Xin chào! Cảm ơn bạn đã nhắn tin. Đội ngũ CSKH của chúng tôi sẽ hỗ trợ bạn ngay.', tone: 'professional' },
          { label: 'Detailed', text: 'Xin chào! Cảm ơn bạn đã liên hệ với chúng tôi. Hiện tại, tin nhắn của bạn đã được ghi nhận. Đội ngũ CSKH sẽ xem xét và phản hồi trong vòng 24 giờ. Nếu cần hỗ trợ khẩn cấp, vui lòng gọi hotline.', tone: 'thorough' }
        ];
      }
    }
    return [
      { label: 'Short', text: 'Cảm ơn bạn đã liên hệ!', tone: 'friendly' },
      { label: 'Standard', text: 'Xin chào! Chúng tôi sẽ hỗ trợ bạn ngay.', tone: 'professional' },
      { label: 'Detailed', text: 'Xin chào! Cảm ơn bạn đã nhắn tin. Đội ngũ CSKH sẽ phản hồi sớm nhất.', tone: 'thorough' }
    ];
  }

  async getQuickReplies(message) {
    const prompt = `Generate 4-6 quick reply options for this customer message. Return JSON array of strings.
Message: "${message}"

Example: ["Cảm ơn bạn", "Vui lòng đợi", "Chuyển đến nhân viên", "Xem đơn hàng"]`;

    const response = await this.callAI([
      { role: 'system', content: 'Generate Vietnamese quick replies. Return JSON array only.' },
      { role: 'user', content: prompt }
    ]);

    if (response) {
      try {
        return JSON.parse(response);
      } catch {
        return ['Cảm ơn bạn', 'Vui lòng đợi', 'Chuyển đến nhân viên', 'Xem thêm'];
      }
    }
    return ['Cảm ơn bạn', 'Vui lòng đợi', 'Chuyển đến nhân viên', 'Xem thêm'];
  }

  fallbackAnalysis(message) {
    const lower = message.toLowerCase();
    let sentiment = 'neutral';
    let category = 'other';
    let priority = 'normal';

    // Simple keyword-based fallback
    if (/tệ|bad|tức giận|giận|phàn nàn|complain|khiếu nại/.test(lower)) {
      sentiment = 'negative';
      priority = 'high';
    }
    if (/tốt|good|cảm ơn|thank|tuyệt|great/.test(lower)) {
      sentiment = 'positive';
    }
    if (/giá|price|bao nhiêu|cost/.test(lower)) category = 'pricing';
    if (/đơn hàng|order|giao hàng|ship/.test(lower)) category = 'order';
    if (/lỗi|error|bug|hỏng|broken/.test(lower)) category = 'technical';
    if (/khẩn cấp|urgent|gấp|emergency/.test(lower)) priority = 'urgent';

    return {
      sentiment,
      category,
      confidence: 0.5,
      priority,
      auto_reply: null,
      keywords: lower.split(/\s+/).slice(0, 5)
    };
  }
}

module.exports = new AIService();
