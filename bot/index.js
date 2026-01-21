require('dotenv').config();
const { Telegraf } = require('telegraf');
const express = require('express');
const cors = require('cors');
const redis = require('redis');
const db = require('./models/database');
const User = require('./models/User');
const Message = require('./models/Message');
const CacheService = require('./services/cacheService');
const StatsService = require('./services/statsService');
const GeminiService = require('./services/geminiService');

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);
const app = express();

app.use(cors());
app.use(express.json());

const redisClient = redis.createClient({
  url: process.env.REDIS_URL,
});

let cacheService;
let statsService;
let geminiService;

async function saveUser(ctx) {
  const from = ctx.from;
  if (!from) return null;

  const userData = {
    telegramId: from.id,
    username: from.username || null,
    firstName: from.first_name || null,
    lastName: from.last_name || null,
  };

  return await User.create(userData);
}

async function saveMessage(ctx, user) {
  if (!ctx.message?.text) return;

  const messageData = {
    userId: user.id,
    chatId: ctx.chat.id,
    messageText: ctx.message.text,
  };

  await Message.create(messageData);
}

async function start() {
  try {
    await redisClient.connect();
    console.log('Redis connected');

    cacheService = new CacheService(redisClient);
    statsService = new StatsService(cacheService);
    geminiService = new GeminiService(cacheService);

    await db.initTables();
    console.log('Database initialized');

    bot.start(async (ctx) => {
      await ctx.reply('Добро пожаловать в Telegram Analytics Bot!\n\nДобавьте меня в групповой чат, и я буду собирать статистику сообщений.\n\nКоманда /stats - получить статистику чата.\nКоманда /analyze - анализ пользователя с помощью AI.\nКоманда /toxic - выявить токсичных пользователей.');
    });

    bot.command('stats', async (ctx) => {
      try {
        if (ctx.chat.type === 'private') {
          await ctx.reply('Эта команда доступна только в групповых чатах.');
          return;
        }

        const data = await statsService.getTopUsers(ctx.chat.id, 'all');
        const text = statsService.formatTopUsers(data, 'all');
        const keyboard = statsService.getStatsKeyboard('all');

        await ctx.reply(text, { reply_markup: keyboard });
      } catch (error) {
        console.error('Stats command error:', error);
        await ctx.reply('Произошла ошибка при получении статистики.');
      }
    });

    bot.command('analyze', async (ctx) => {
      try {
        if (ctx.chat.type === 'private') {
          await ctx.reply('Эта команда доступна только в групповых чатах.');
          return;
        }

        let targetUser = null;
        let targetTelegramId = null;

        if (ctx.message.reply_to_message) {
          targetUser = ctx.message.reply_to_message.from;
          targetTelegramId = targetUser.id;
        } else {
          const commandText = ctx.message.text;
          const usernameMatch = commandText.match(/@(\w+)/);
          
          if (!usernameMatch) {
            await ctx.reply('Используйте: /analyze @username или ответьте на сообщение пользователя командой /analyze');
            return;
          }

          const username = usernameMatch[1];
          const users = await User.getAll();
          const foundUser = users.find(u => u.username === username);
          
          if (!foundUser) {
            await ctx.reply(`Пользователь @${username} не найден в базе данных.`);
            return;
          }
          
          targetTelegramId = foundUser.telegram_id;
          targetUser = foundUser;
        }

        const statusMsg = await ctx.reply('⏳ Анализирую сообщения пользователя...');

        const messages = await Message.getUserMessagesByTelegramId(ctx.chat.id, targetTelegramId, 100);

        if (messages.length === 0) {
          await ctx.telegram.editMessageText(
            ctx.chat.id,
            statusMsg.message_id,
            null,
            'У этого пользователя нет сообщений в данном чате.'
          );
          return;
        }

        const userData = {
          username: targetUser.username,
          firstName: targetUser.first_name,
          lastName: targetUser.last_name,
          messages: messages,
        };

        const analysis = await geminiService.analyzeUser(userData);

        await ctx.telegram.editMessageText(
          ctx.chat.id,
          statusMsg.message_id,
          null,
          analysis
        );

      } catch (error) {
        console.error('Analyze command error:', error);
        await ctx.reply('Произошла ошибка при анализе пользователя.');
      }
    });

    bot.command('toxic', async (ctx) => {
      try {
        if (ctx.chat.type === 'private') {
          await ctx.reply('Эта команда доступна только в групповых чатах.');
          return;
        }

        const data = await geminiService.analyzeToxicity(ctx.chat.id, 'all');
        const text = geminiService.formatToxicReport(data, 'all');
        const keyboard = geminiService.getToxicKeyboard('all');

        await ctx.reply(text, { reply_markup: keyboard });
      } catch (error) {
        console.error('Toxic command error:', error);
        await ctx.reply('Произошла ошибка при анализе токсичности.');
      }
    });

    bot.on('callback_query', async (ctx) => {
      try {
        const callbackData = ctx.callbackQuery.data;

        if (callbackData.startsWith('stats_')) {
          const period = callbackData.replace('stats_', '');
          
          const data = await statsService.getTopUsers(ctx.chat.id, period);
          const text = statsService.formatTopUsers(data, period);
          const keyboard = statsService.getStatsKeyboard(period);

          await ctx.editMessageText(text, { reply_markup: keyboard });
          await ctx.answerCbQuery();
        }

        if (callbackData.startsWith('toxic_')) {
          const period = callbackData.replace('toxic_', '');
          
          const data = await geminiService.analyzeToxicity(ctx.chat.id, period);
          const text = geminiService.formatToxicReport(data, period);
          const keyboard = geminiService.getToxicKeyboard(period);

          await ctx.editMessageText(text, { reply_markup: keyboard });
          await ctx.answerCbQuery();
        }
      } catch (error) {
        console.error('Callback query error:', error);
        await ctx.answerCbQuery('Произошла ошибка');
      }
    });

    bot.on('text', async (ctx) => {
      try {
        const user = await saveUser(ctx);
        if (user) {
          await saveMessage(ctx, user);
        }
      } catch (error) {
        console.error('Error processing message:', error);
      }
    });

    app.post('/api/analyze', async (req, res) => {
      try {
        const { username } = req.body;

        if (!username) {
          return res.status(400).json({ error: 'Username обязателен' });
        }

        const cleanUsername = username.replace('@', '');

        const users = await User.getAll();
        const user = users.find(u => u.username === cleanUsername);

        if (!user) {
          return res.status(404).json({ error: `Пользователь @${cleanUsername} не найден в базе данных` });
        }

        const messages = await Message.getUserMessagesByTelegramId(-1, user.telegram_id, 100);

        if (messages.length === 0) {
          return res.status(404).json({ error: 'У этого пользователя нет сообщений' });
        }

        const userData = {
          username: user.username,
          firstName: user.first_name,
          lastName: user.last_name,
          messages: messages,
        };

        const analysis = await geminiService.analyzeUser(userData);

        return res.status(200).json({
          success: true,
          analysis: analysis,
          messageCount: messages.length,
        });

      } catch (error) {
        console.error('Analyze API error:', error);
        
        if (error.status === 429) {
          return res.status(429).json({ 
            error: 'Превышен лимит запросов к Gemini API',
            details: 'Пожалуйста, попробуйте через несколько минут.'
          });
        }
        
        return res.status(500).json({ 
          error: 'Произошла ошибка при анализе пользователя',
          details: error.message 
        });
      }
    });

    app.listen(3001, () => {
      console.log('API server listening on port 3001');
    });

    await bot.launch();
    console.log('Bot started successfully');

    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));
  } catch (error) {
    console.error('Bot start error:', error);
    process.exit(1);
  }
}

start();
