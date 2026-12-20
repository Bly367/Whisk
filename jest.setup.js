global.fetch = () => {
  throw new Error('real network in tests');
};
process.env.TZ = 'America/Los_Angeles';
