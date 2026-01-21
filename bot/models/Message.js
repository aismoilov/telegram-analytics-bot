const db = require('./database');

class Message {
  async create(messageData) {
    const { userId, chatId, messageText } = messageData;
    
    const result = await db.query(
      `INSERT INTO messages (user_id, chat_id, message_text)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, chatId, messageText]
    );
    
    return result.rows[0];
  }

  async getAllByChat(chatId, limit = 100) {
    const result = await db.query(
      `SELECT m.*, u.username, u.first_name, u.last_name
       FROM messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.chat_id = $1
       ORDER BY m.created_at DESC
       LIMIT $2`,
      [chatId, limit]
    );
    return result.rows;
  }

  async getAllByUser(userId, limit = 100) {
    const result = await db.query(
      `SELECT * FROM messages
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return result.rows;
  }

  async getStats(chatId) {
    const result = await db.query(`
      SELECT 
        COUNT(*) as total_messages,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as messages_24h,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '7 days' THEN 1 END) as messages_7d
      FROM messages
      WHERE chat_id = $1
    `, [chatId]);
    return result.rows[0];
  }

  async getTopUsers(chatId, limit = 10) {
    const result = await db.query(`
      SELECT 
        u.id,
        u.telegram_id,
        u.username,
        u.first_name,
        u.last_name,
        COUNT(m.id) as message_count
      FROM users u
      JOIN messages m ON u.id = m.user_id
      WHERE m.chat_id = $1
      GROUP BY u.id
      ORDER BY message_count DESC
      LIMIT $2
    `, [chatId, limit]);
    return result.rows;
  }

  async getRecentMessages(chatId, limit = 50) {
    const result = await db.query(`
      SELECT 
        m.id,
        m.message_text,
        m.created_at,
        u.username,
        u.first_name,
        u.last_name
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = $1
      ORDER BY m.created_at DESC
      LIMIT $2
    `, [chatId, limit]);
    return result.rows;
  }

  async getTopUsersByPeriod(chatId, period, limit = 10) {
    let timeCondition = '';
    
    switch (period) {
      case 'today':
        timeCondition = "AND m.created_at > CURRENT_DATE";
        break;
      case 'week':
        timeCondition = "AND m.created_at > NOW() - INTERVAL '7 days'";
        break;
      case 'month':
        timeCondition = "AND m.created_at > NOW() - INTERVAL '30 days'";
        break;
      case 'all':
      default:
        timeCondition = '';
    }

    const result = await db.query(`
      SELECT 
        u.id,
        u.telegram_id,
        u.username,
        u.first_name,
        u.last_name,
        COUNT(m.id) as message_count
      FROM users u
      JOIN messages m ON u.id = m.user_id
      WHERE m.chat_id = $1 ${timeCondition}
      GROUP BY u.id
      ORDER BY message_count DESC
      LIMIT $2
    `, [chatId, limit]);
    return result.rows;
  }

  async getStatsByPeriod(chatId, period) {
    let timeCondition = '';
    
    switch (period) {
      case 'today':
        timeCondition = "AND created_at > CURRENT_DATE";
        break;
      case 'week':
        timeCondition = "AND created_at > NOW() - INTERVAL '7 days'";
        break;
      case 'month':
        timeCondition = "AND created_at > NOW() - INTERVAL '30 days'";
        break;
      case 'all':
      default:
        timeCondition = '';
    }

    const result = await db.query(`
      SELECT 
        COUNT(*) as total_messages,
        COUNT(DISTINCT user_id) as unique_users
      FROM messages
      WHERE chat_id = $1 ${timeCondition}
    `, [chatId]);
    return result.rows[0];
  }

  async getUserMessages(chatId, userId, limit = 100) {
    const result = await db.query(`
      SELECT 
        m.id,
        m.message_text,
        m.created_at
      FROM messages m
      WHERE m.chat_id = $1 AND m.user_id = $2
      ORDER BY m.created_at DESC
      LIMIT $3
    `, [chatId, userId, limit]);
    return result.rows;
  }

  async getUserMessagesByTelegramId(chatId, telegramId, limit = 100) {
    const result = await db.query(`
      SELECT 
        m.id,
        m.message_text,
        m.created_at
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = $1 AND u.telegram_id = $2
      ORDER BY m.created_at DESC
      LIMIT $3
    `, [chatId, telegramId, limit]);
    return result.rows;
  }

  async getMessagesByPeriod(chatId, period, limit = 1000) {
    let timeCondition = '';
    
    switch (period) {
      case 'today':
        timeCondition = "AND m.created_at > CURRENT_DATE";
        break;
      case 'week':
        timeCondition = "AND m.created_at > NOW() - INTERVAL '7 days'";
        break;
      case 'month':
        timeCondition = "AND m.created_at > NOW() - INTERVAL '30 days'";
        break;
      case 'all':
      default:
        timeCondition = '';
    }

    const result = await db.query(`
      SELECT 
        m.id,
        m.message_text,
        m.created_at,
        u.telegram_id,
        u.username,
        u.first_name,
        u.last_name
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = $1 ${timeCondition}
      ORDER BY m.created_at DESC
      LIMIT $2
    `, [chatId, limit]);
    return result.rows;
  }
}

module.exports = new Message();
