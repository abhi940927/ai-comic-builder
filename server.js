require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Pollinations AI Text endpoint route
// Pollinations handles raw text payloads nicely
// Pollinations free text API: https://text.pollinations.ai/
app.post('/api/chat', async (req, res) => {
    try {
        const { messages, context } = req.body;
        const systemMessage = {
            role: "system",
            content: "You are the " + (context === 'dialogue' ? "Dialogue Assistant" : "Plot Assistant") + " for an AI Comic Universe Builder. Provide creative, short, engaging advice, scripts, or character ideas. Output in plain text, short and concise."
        };
        const conversation = [systemMessage, ...messages];
        
        // Send a POST with an array of objects for multi-turn chat
        const response = await axios.post('https://text.pollinations.ai/', {
            messages: conversation,
            model: 'openai' // Model parameter is optional but guides the API
        }, {
            headers: { 'Content-Type': 'application/json' }
        });
        
        res.json({ reply: response.data });
    } catch (error) {
        console.error('Error hitting Pollinations text API:', error.message);
        res.status(500).json({ error: 'Failed to generate chat response' });
    }
});

// Image prompt generation endpoint
// Proxies the construction of the URL and handles seeds
app.post('/api/generate-image', async (req, res) => {
    const { prompt, width, height, seed } = req.body;
    if (!prompt) return res.status(400).json({ error: "Prompt is required" });
    
    const encodedPrompt = encodeURIComponent(prompt);
    // Use Math.random for seed to ensure new images every time if seed not explicitly given
    const imgSeed = seed || Math.floor(Math.random() * 1000000);
    const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width || 512}&height=${height || 512}&nologo=true&seed=${imgSeed}`;
    
    try {
        // Proxy the image through the backend to avoid browser adblockers or strict CORS rules
        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        res.set('Content-Type', 'image/jpeg');
        res.send(response.data);
    } catch (error) {
        console.error('Error proxying image from Pollinations:', error.message);
        res.status(500).json({ error: 'Failed to generate image' });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 AI Comic Universe Builder server running at http://localhost:${PORT}`);
});
