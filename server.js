// server.js
const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const scanRoutes = require('./routes/scanRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Public
app.use('/public', express.static(path.join(__dirname, 'public')));

// Body parser
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Route
app.use('/', scanRoutes);

// 404
app.use((req, res) => {
  res.status(404).render('home', { error: 'Page not found' });
});

app.listen(PORT, () => {
  console.log(`Advanced Port Scanner running at http://localhost:${PORT}`);
});
