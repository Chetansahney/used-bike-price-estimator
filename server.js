import express from 'express'; // Vercel detects an Express app by this import
import app from './src/app.js';

const server = express();
server.disable('x-powered-by');
server.use(app);

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`Bike price estimator running at http://localhost:${port}`));

export default server;
