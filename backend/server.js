const express = require('express');
const app = express();
const PORT = process.env.PORT || 5000;

app.get('/api', (req, res) => {
  res.json({ 
    status: "success", 
    message: "Halo dari Node.js Backend!" 
  });
});

app.listen(PORT, () => {
  console.log(`Backend server berjalan di port ${PORT}`);
});
