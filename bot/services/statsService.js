const Message = require('../models/Message');
const config = require('../config');

class StatsService {
  constructor(cacheService) {
    this.cache = cacheService;
  }

  async getTopUsers(chatId, period = 'all') {
    const cacheKey = this.cache.generateKey('top_users', chatId, period);
    const cached = await this.cache.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    const topUsers = await Message.getTopUsersByPeriod(
      chatId,
      period,
      config.stats.topUsersLimit
    );
    const stats = await Message.getStatsByPeriod(chatId, period);

    const result = {
      topUsers,
      totalMessages: parseInt(stats.total_messages),
      uniqueUsers: parseInt(stats.unique_users),
    };

    await this.cache.set(cacheKey, result);
    return result;
  }

  formatTopUsers(data, period) {
    const periodLabels = {
      today: 'сегодня',
      week: 'неделю',
      month: 'месяц',
      all: 'все время',
    };

    let text = `📊 Статистика чата за ${periodLabels[period]}:\n\n`;

    if (data.topUsers.length === 0) {
      text += 'Нет данных за выбранный период';
      return text;
    }

    data.topUsers.forEach((user, index) => {
      const userName = user.username 
        ? `@${user.username}` 
        : `${user.first_name || ''} ${user.last_name || ''}`.trim();
      
      text += `${index + 1}. ${userName} - ${user.message_count} ${this.pluralizeMessages(user.message_count)}\n`;
    });

    text += `\n📈 Всего: ${this.formatNumber(data.totalMessages)} ${this.pluralizeMessages(data.totalMessages)} от ${data.uniqueUsers} ${this.pluralizeUsers(data.uniqueUsers)}`;

    return text;
  }

  pluralizeMessages(count) {
    const lastDigit = count % 10;
    const lastTwoDigits = count % 100;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
      return 'сообщений';
    }

    if (lastDigit === 1) {
      return 'сообщение';
    }

    if (lastDigit >= 2 && lastDigit <= 4) {
      return 'сообщения';
    }

    return 'сообщений';
  }

  pluralizeUsers(count) {
    const lastDigit = count % 10;
    const lastTwoDigits = count % 100;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
      return 'пользователей';
    }

    if (lastDigit === 1) {
      return 'пользователя';
    }

    if (lastDigit >= 2 && lastDigit <= 4) {
      return 'пользователей';
    }

    return 'пользователей';
  }

  formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  getStatsKeyboard(currentPeriod = 'all') {
    const buttons = [
      [
        { text: currentPeriod === 'today' ? '✅ За сегодня' : 'За сегодня', callback_data: 'stats_today' },
        { text: currentPeriod === 'week' ? '✅ За неделю' : 'За неделю', callback_data: 'stats_week' },
      ],
      [
        { text: currentPeriod === 'month' ? '✅ За месяц' : 'За месяц', callback_data: 'stats_month' },
        { text: currentPeriod === 'all' ? '✅ За всё время' : 'За всё время', callback_data: 'stats_all' },
      ],
    ];

    return { inline_keyboard: buttons };
  }
}

module.exports = StatsService;
