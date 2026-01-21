module.exports = {
  cache: {
    ttl: parseInt(process.env.CACHE_TTL) || 1200,
  },
  stats: {
    topUsersLimit: 10,
  },
};
