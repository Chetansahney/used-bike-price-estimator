import app from './src/app.js';

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Bike price estimator running at http://localhost:${port}`));

export default app;
