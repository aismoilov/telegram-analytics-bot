const { GoogleGenerativeAI } = require('@google/generative-ai');
const Message = require('../models/Message');

class GeminiService {
  constructor(cacheService) {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemma-3-4b-it' });
    this.cache = cacheService;
  }

  async analyzeUser(userData) {
    const { username, firstName, lastName, messages } = userData;
    
    const userName = username || `${firstName || ''} ${lastName || ''}`.trim();
    
    const prompt = this.buildAnalysisPrompt(userName, messages);
    
    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error('Gemini API error:', error);
      throw new Error('Ошибка при анализе данных');
    }
  }

  buildAnalysisPrompt(userName, messages) {
    const messagesText = messages.map((msg, index) => {
      const time = new Date(msg.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      return `[${time}] ${msg.message_text}`;
    }).join('\n');

    return `
Проанализируй стиль общения пользователя ${userName} на основе его сообщений в групповом чате.

Сообщения пользователя (${messages.length} штук):
${messagesText}

Предоставь краткий анализ в следующем формате:

📊 Анализ пользователя ${userName}

Стиль: [опиши стиль общения - формальный/неформальный, дружелюбный/сдержанный и т.д.]

Темы: [перечисли основные темы, которые обсуждает пользователь]

Активность: [укажи примерное время активности на основе временных меток сообщений]

Тональность: [позитивная/нейтральная/негативная]

Особенности: [уникальные черты стиля общения - использование эмодзи, сленга, частые вопросы и т.д.]

На основе ${messages.length} сообщений.

Отвечай кратко и структурированно на русском языке.
    `.trim();
  }

  formatAnalysisResult(analysisText, messageCount) {
    return analysisText;
  }

  async analyzeToxicity(chatId, period = 'all') {
    const cacheKey = this.cache.generateKey('toxic_users', chatId, period);
    const cached = await this.cache.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    const topUsers = await Message.getTopUsersByPeriod(chatId, period, 50);
    
    console.log(`Analyzing ${topUsers.length} users for toxicity`);
    
    const toxicData = [];
    
    for (const user of topUsers) {
      const messages = await Message.getUserMessagesByTelegramId(chatId, user.telegram_id, 100);
      
      console.log(`User ${user.username || user.first_name} has ${messages.length} messages`);
      
      if (messages.length === 0) {
        continue;
      }
      
      const toxicityScore = await this.analyzeToxicityByAI(messages);
      
      if (toxicityScore !== null) {
        console.log(`User ${user.username || user.first_name} toxicity: ${toxicityScore.level} (${toxicityScore.score})`);
        toxicData.push({
          user,
          toxicityScore,
          totalMessages: messages.length,
        });
      }
    }

    console.log(`Total toxic data entries: ${toxicData.length}`);
    
    const sortedData = toxicData
      .filter(item => item.toxicityScore.level !== 'clean')
      .sort((a, b) => b.toxicityScore.score - a.toxicityScore.score)
      .slice(0, 10);

    console.log(`Filtered toxic users: ${sortedData.length}`);

    const result = {
      users: sortedData,
      totalAnalyzed: toxicData.length,
    };

    await this.cache.set(cacheKey, result);
    return result;
  }

  async analyzeToxicityByAI(messages) {
    const messagesText = messages.slice(0, 50).map(msg => msg.message_text).join('\n');
    
    const prompt = `
Проанализируй сообщения пользователя и определи уровень токсичности.

Сообщения:
${messagesText}

Оцени токсичность по шкале от 0 до 100, где:
0-20 - чистое общение (clean)
21-40 - слегка негативное (low)
41-60 - умеренно токсичное (medium)
61-80 - токсичное (high)
81-100 - очень токсичное (extreme)

Токсичность включает: грубость, оскорбления, агрессию, мат, унижения, угрозы, провокации.

Ответь ТОЛЬКО в формате JSON без дополнительного текста:
{
  "score": число от 0 до 100,
  "level": "clean" | "low" | "medium" | "high" | "extreme",
  "reason": "краткое объяснение на русском"
}
`.trim();

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      console.log('AI Response for toxicity:', text);
      
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log('Parsed toxicity:', parsed);
        return parsed;
      }
      
      console.log('No JSON found in AI response');
      return null;
    } catch (error) {
      console.error('Gemini API error in toxicity analysis:', error);
      return null;
    }
  }

  formatToxicReport(data, period) {
    const periodLabels = {
      today: 'сегодня',
      week: 'неделю',
      month: 'месяц',
      all: 'все время',
    };

    const levelEmoji = {
      low: '🟡',
      medium: '🟠',
      high: '🔴',
      extreme: '☢️',
    };

    const levelLabels = {
      low: 'слегка негативное',
      medium: 'умеренно токсичное',
      high: 'токсичное',
      extreme: 'очень токсичное',
    };

    let text = `☢️ Токсичные пользователи за ${periodLabels[period]}:\n\n`;

    if (data.users.length === 0) {
      text += '✅ Токсичных пользователей не обнаружено!';
      return text;
    }

    data.users.forEach((item, index) => {
      const userName = item.user.username 
        ? `@${item.user.username}` 
        : `${item.user.first_name || ''} ${item.user.last_name || ''}`.trim();
      
      const emoji = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;
      const level = item.toxicityScore.level;
      
      text += `${emoji} ${userName}\n`;
      text += `   ${levelEmoji[level]} Уровень: ${levelLabels[level]} (${item.toxicityScore.score}/100)\n`;
      text += `   📊 Проанализировано сообщений: ${item.totalMessages}\n`;
      text += `   💬 ${item.toxicityScore.reason}\n\n`;
    });

    text += `\n📈 Проанализировано пользователей: ${data.totalAnalyzed}`;

    return text;
  }

  getToxicKeyboard(currentPeriod = 'all') {
    const buttons = [
      [
        { text: currentPeriod === 'today' ? '✅ За сегодня' : 'За сегодня', callback_data: 'toxic_today' },
        { text: currentPeriod === 'week' ? '✅ За неделю' : 'За неделю', callback_data: 'toxic_week' },
      ],
      [
        { text: currentPeriod === 'month' ? '✅ За месяц' : 'За месяц', callback_data: 'toxic_month' },
        { text: currentPeriod === 'all' ? '✅ За всё время' : 'За всё время', callback_data: 'toxic_all' },
      ],
    ];

    return { inline_keyboard: buttons };
  }
}

module.exports = GeminiService;
