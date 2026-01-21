import { describe, it, expect, vi, beforeEach } from 'vitest';
import GeminiService from '../../services/geminiService.js';

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: vi.fn(() => ({
    getGenerativeModel: vi.fn(() => ({
      generateContent: vi.fn(),
    })),
  })),
}));

vi.mock('../../models/Message.js', () => ({
  default: {
    getTopUsersByPeriod: vi.fn(),
    getUserMessagesByTelegramId: vi.fn(),
  },
}));

describe('GeminiService', () => {
  let cacheService;
  let geminiService;

  beforeEach(() => {
    cacheService = {
      get: vi.fn(),
      set: vi.fn(),
      generateKey: vi.fn((prefix, chatId, period) => `${prefix}:${chatId}:${period}`),
    };
    geminiService = new GeminiService(cacheService);
  });

  describe('buildAnalysisPrompt', () => {
    it('должен создать корректный промпт для анализа пользователя', () => {
      const messages = [
        { message_text: 'Привет всем!', created_at: new Date('2026-01-21T10:00:00Z') },
        { message_text: 'Как дела?', created_at: new Date('2026-01-21T10:05:00Z') },
      ];

      const prompt = geminiService.buildAnalysisPrompt('John', messages);

      expect(prompt).toContain('Проанализируй стиль общения пользователя John');
      expect(prompt).toContain('Привет всем!');
      expect(prompt).toContain('Как дела?');
      expect(prompt).toContain('Стиль:');
      expect(prompt).toContain('Темы:');
      expect(prompt).toContain('Тональность:');
    });
  });

  describe('formatToxicReport', () => {
    it('должен форматировать отчет о токсичных пользователях', () => {
      const data = {
        users: [
          {
            user: { username: 'toxic_user', first_name: 'Toxic' },
            toxicityScore: { level: 'high', score: 75, reason: 'Частые оскорбления' },
            totalMessages: 50,
          },
        ],
        totalAnalyzed: 10,
      };

      const result = geminiService.formatToxicReport(data, 'week');

      expect(result).toContain('☢️ Токсичные пользователи за неделю');
      expect(result).toContain('🥇 @toxic_user');
      expect(result).toContain('🔴 Уровень: токсичное (75/100)');
      expect(result).toContain('Частые оскорбления');
      expect(result).toContain('Проанализировано пользователей: 10');
    });

    it('должен обработать отсутствие токсичных пользователей', () => {
      const data = {
        users: [],
        totalAnalyzed: 5,
      };

      const result = geminiService.formatToxicReport(data, 'all');

      expect(result).toContain('✅ Токсичных пользователей не обнаружено!');
    });

    it('должен использовать правильные эмодзи для уровней токсичности', () => {
      const dataLow = {
        users: [
          {
            user: { username: 'user1' },
            toxicityScore: { level: 'low', score: 30, reason: 'test' },
            totalMessages: 10,
          },
        ],
        totalAnalyzed: 1,
      };

      const dataMedium = {
        users: [
          {
            user: { username: 'user2' },
            toxicityScore: { level: 'medium', score: 50, reason: 'test' },
            totalMessages: 10,
          },
        ],
        totalAnalyzed: 1,
      };

      expect(geminiService.formatToxicReport(dataLow, 'all')).toContain('🟡');
      expect(geminiService.formatToxicReport(dataMedium, 'all')).toContain('🟠');
    });
  });

  describe('getToxicKeyboard', () => {
    it('должен создать клавиатуру для фильтрации токсичности', () => {
      const keyboard = geminiService.getToxicKeyboard('month');

      expect(keyboard).toHaveProperty('inline_keyboard');
      expect(keyboard.inline_keyboard).toHaveLength(2);
      expect(keyboard.inline_keyboard[0][0].callback_data).toBe('toxic_today');
      expect(keyboard.inline_keyboard[1][0].text).toBe('✅ За месяц');
    });
  });
});
