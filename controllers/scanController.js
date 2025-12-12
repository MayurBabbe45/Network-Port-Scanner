// controllers/scanController.js
const scanService = require('../services/scanService');

exports.showHome = (req, res) => {
  res.render('home', { error: null });
};

exports.handleScan = async (req, res) => {
  try {
    const {
      target,
      ports,            // e.g. "22,80,443" or "1-1024"
      concurrency = 200,
      timeout = 3000,
      randomDelay = true,
      delayMin = 5,
      delayMax = 100
    } = req.body;

    if (!target || !ports) {
      return res.render('home', { error: 'Please provide both target and ports.' });
    }

    // start scanning
   
    const options = {
      concurrency: Number(concurrency),
      timeout: Number(timeout),
      randomDelay: randomDelay === 'on' || randomDelay === true,
      delayMin: Number(delayMin),
      delayMax: Number(delayMax)
    };

    const result = await scanService.scan(target.trim(), ports.trim(), options);

    // render results
    res.render('results', { result, options });
  } catch (err) {
    console.error(err);
    res.render('home', { error: 'An error occurred while scanning. Check server logs.' });
  }
};
