const createVercelHandler = require('../server/vercel-handler');

module.exports = createVercelHandler(require('../server/routes/lembretes'));
