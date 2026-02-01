// Simplified Full Server - Express 4.x + GCS + Basic Routes
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Storage } = require('@google-cloud/storage');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;

console.log('[Server] Starting...');

// Middleware
app.use(cors());
app.use(express.json());

console.log('[Server] Middleware loaded');

// GCS Setup
const BUCKET_NAME = process.env.GCS_BUCKET_NAME;
let gcsStorage = null;
let gcsBucket = null;

if (BUCKET_NAME) {
    try {
        gcsStorage = new Storage();
        gcsBucket = gcsStorage.bucket(BUCKET_NAME);
        console.log('[Server] GCS Bucket:', BUCKET_NAME);
    } catch (e) {
        console.error('[Server] GCS init error:', e.message);
    }
}

// Multer setup
const upload = multer({ storage: multer.memoryStorage() });
console.log('[Server] Multer loaded');

// Health check
app.get('/health', (req, res) => {
    console.log('[Server] Health hit');
    res.json({ status: 'ok', gcs: !!gcsBucket });
});

// Auth check endpoint
app.post('/api/auth', (req, res) => {
    console.log('[Server] Auth hit');
    const PASSWORD = process.env.APP_PASSWORD || 'changeme123';
    const { password } = req.body;
    if (password === PASSWORD) {
        res.json({ success: true });
    } else {
        res.status(401).json({ error: 'Invalid password' });
    }
});

// Simple records endpoint
app.get('/api/records', (req, res) => {
    console.log('[Server] Records hit');
    res.json({ records: {} });
});

console.log('[Server] API routes defined');

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
    const clientPath = path.join(__dirname, '../client/dist');
    console.log('[Server] Static path:', clientPath);

    if (fs.existsSync(clientPath)) {
        console.log('[Server] Static dir exists');
        app.use(express.static(clientPath));

        // SPA fallback - MUST be after API routes
        app.get('*', (req, res) => {
            console.log('[Server] SPA fallback:', req.url);
            res.sendFile(path.join(clientPath, 'index.html'));
        });
    } else {
        console.error('[Server] Static dir NOT found!');
    }
}

console.log('[Server] About to listen...');

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Running on http://0.0.0.0:${PORT}`);
});
