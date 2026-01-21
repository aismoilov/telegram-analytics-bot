import { describe, it, expect, vi, beforeEach } from 'vitest';
import StatsService from '../../services/statsService.js';

describe('StatsService', () => {
  let cacheService;
  let statsService;

  beforeEach(() => {
    cacheService = {
      get: vi.fn(),
      set: vi.fn(),
      generateKey: vi.fn((prefix, chatId, period) => `${prefix}:${chatId}:${period}`),
    };
    statsService = new StatsService(cacheService);
  });

  describe('formatTopUsers', () => {
    it('должен правильно форматировать список топ пользователей', () => {
      const data = {
        topUsers: [
          { username: 'john', first_name: 'John', last_name: 'Doe', message_count: '100' },
          { username: null, first_name: 'Jane', last_name: 'Smith', message_count: '50' },
        ],
        totalMessages: 150,
        uniqueUsers: 2,
      };

      const result = statsService.formatTopUsers(data, 'all');

      expect(result).toContain('📊 Статистика чата за все время');
      expect(result).toContain('@john');
      expect(result).toContain('100 сообщений');
      expect(result).toContain('Jane Smith');
      expect(result).toContain('50 сообщений');
      expect(result).toContain('Всего: 150');
    });

    it('должен правильно склонять слово "сообщение"', () => {
      const data1 = {
        topUsers: [{ username: 'test', message_count: '1' }],
        totalMessages: 1,
        uniqueUsers: 1,
      };
      const data2 = {
        topUsers: [{ username: 'test', message_count: '2' }],
        totalMessages: 2,
        uniqueUsers: 1,
      };
      const data5 = {
        topUsers: [{ username: 'test', message_count: '5' }],
        totalMessages: 5,
        uniqueUsers: 1,
      };

      expect(statsService.formatTopUsers(data1, 'all')).toContain('1 сообщение');
      expect(statsService.formatTopUsers(data2, 'all')).toContain('2 сообщения');
      expect(statsService.formatTopUsers(data5, 'all')).toContain('5 сообщений');
    });

    it('должен обработать пустой список пользователей', () => {
      const data = { topUsers: [], totalMessages: 0, uniqueUsers: 0 };
      const result = statsService.formatTopUsers(data, 'all');

      expect(result).toContain('Нет данных за выбранный период');
    });
  });

  describe('getStatsKeyboard', () => {
    it('должен создать клавиатуру с кнопками периодов', () => {
      const keyboard = statsService.getStatsKeyboard('week');

      expect(keyboard).toHaveProperty('inline_keyboard');
      expect(keyboard.inline_keyboard).toHaveLength(2);
      expect(keyboard.inline_keyboard[0][0].text).toBe('За сегодня');
      expect(keyboard.inline_keyboard[0][1].text).toBe('✅ За неделю');
      expect(keyboard.inline_keyboard[1][0].text).toBe('За месяц');
      expect(keyboard.inline_keyboard[1][1].text).toBe('За всё время');
    });

    it('должен отметить текущий период галочкой', () => {
      const keyboard = statsService.getStatsKeyboard('today');

      const todayButton = keyboard.inline_keyboard[0][0];
      expect(todayButton.text).toBe('✅ За сегодня');
      expect(todayButton.callback_data).toBe('stats_today');
    });
  });
});
