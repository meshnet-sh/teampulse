// Full Server - Express 4.x + GCS Storage + All API Routes
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Storage } = require('@google-cloud/storage');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8080;
const PASSWORD = process.env.APP_PASSWORD || 'changeme123';

console.log('[Server] Starting...');

// Middleware
app.use(cors());
app.use(express.json());

// Request logger
app.use((req, res, next) => {
    console.log(`[Request] ${req.method} ${req.url} - UA: ${req.get('User-Agent')}`);
    next();
});

// GCS Setup
const BUCKET_NAME = process.env.GCS_BUCKET_NAME;
let gcsBucket = null;

if (BUCKET_NAME) {
    const gcsStorage = new Storage();
    gcsBucket = gcsStorage.bucket(BUCKET_NAME);
    console.log('[Server] GCS Bucket:', BUCKET_NAME);
} else {
    console.log('[Server] No GCS bucket, using memory storage');
}

// In-memory storage fallback (for records metadata)
let recordsData = {};

// Multer setup
const upload = multer({ storage: multer.memoryStorage() });

// Helper functions
const sanitizeName = (name) => {
    return name.replace(/[<>:"/\\|?*]/g, '_').trim();
};

// Load records from GCS if available
async function loadRecords() {
    if (!gcsBucket) return {};
    try {
        const file = gcsBucket.file('records.json');
        const [exists] = await file.exists();
        if (exists) {
            const [content] = await file.download();
            const data = JSON.parse(content.toString());
            // 验证数据格式，确保每个人的记录都是数组
            const validatedData = {};
            for (const [person, sessions] of Object.entries(data)) {
                if (Array.isArray(sessions)) {
                    validatedData[person] = sessions;
                } else {
                    console.warn(`[Server] Invalid data format for ${person}, expected array`);
                    // 如果是对象但不是数组，尝试转换
                    if (sessions && typeof sessions === 'object') {
                        validatedData[person] = Object.values(sessions).filter(s => s && typeof s === 'object');
                    }
                }
            }
            return validatedData;
        }
    } catch (e) {
        console.error('[Server] Error loading records:', e.message);
    }
    return {};
}

async function saveRecords(data) {
    if (!gcsBucket) {
        recordsData = data;
        return;
    }
    try {
        const file = gcsBucket.file('records.json');
        await file.save(JSON.stringify(data, null, 2), { contentType: 'application/json' });
    } catch (e) {
        console.error('[Server] Error saving records:', e.message);
    }
}

// Initialize records
loadRecords().then(data => {
    recordsData = data;
    console.log('[Server] Records loaded');
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', gcs: !!gcsBucket });
});

// Auth
app.post('/api/auth', (req, res) => {
    const { password } = req.body;
    const trimmedPassword = password ? password.trim() : '';
    console.log('[Auth] Received password length:', trimmedPassword.length, 'Expected length:', PASSWORD.length, 'First Char:', trimmedPassword.charAt(0));

    // Case-insensitive comparison for mobile compatibility
    if (trimmedPassword.toLowerCase() === PASSWORD.toLowerCase()) {
        res.json({ success: true });
    } else {
        console.log('[Auth] Match: false');
        res.status(401).json({ error: 'Invalid password' });
    }
});

// Get records
app.get('/api/records', (req, res) => {
    const { password } = req.query;
    if (password !== PASSWORD) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    res.json({ records: recordsData });
});

// Multer fields for upload
const uploadFields = upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'notes', maxCount: 1 }, // Assuming notes can also be a file, though current logic uses req.body.notes
    { name: 'file', maxCount: 1 } // Support legacy client 'file' field
]);

// Upload audio
app.post('/api/upload', uploadFields, async (req, res) => {
    try {
        const { password, personName, meetingTitle, meetingDate, sessionId } = req.body;
        const notes = req.body.notes; // Notes are expected in req.body

        if (password !== PASSWORD && password.toLowerCase() !== PASSWORD.toLowerCase()) {
            return res.status(401).json({ error: 'Valid password required' });
        }

        if (!personName || !sessionId) {
            return res.status(400).json({ error: 'Missing Person Name or Session ID' });
        }

        const safePerson = sanitizeName(personName);
        const safeSession = sanitizeName(sessionId);

        // Initialize person records if needed
        if (!recordsData[safePerson]) {
            recordsData[safePerson] = [];
        }

        // Find or create session
        let session = recordsData[safePerson].find(s => s.sessionId === sessionId);
        if (!session) {
            session = {
                personName,
                meetingTitle: meetingTitle || '',
                meetingDate: meetingDate || new Date().toISOString().split('T')[0],
                sessionId,
                hasNotes: false,
                hasAudio: false,
                updatedAt: new Date().toISOString()
            };
            recordsData[safePerson].push(session);
        }

        // Save audio if provided
        const audioFiles = req.files ? (req.files['audio'] || req.files['file']) : null;
        if (audioFiles && audioFiles[0]) {
            const audioFile = audioFiles[0];
            const mimeType = audioFile.mimetype || 'audio/webm';

            // Determine extension
            let ext = 'webm';
            if (mimeType.includes('mp4') || mimeType.includes('m4a') || mimeType.includes('aac')) {
                ext = 'mp4';
            }

            const audioPath = `${safePerson}/${safeSession}/audio.${ext}`;
            if (gcsBucket) {
                const file = gcsBucket.file(audioPath);
                await file.save(audioFile.buffer, { contentType: mimeType });
            }
            session.hasAudio = true;
            session.audioExt = ext; // Store extension
            session.audioMime = mimeType; // Store original mime
        }

        // Save notes if provided
        if (notes) {
            const notesPath = `${safePerson}/${safeSession}/notes.txt`;
            if (gcsBucket) {
                const file = gcsBucket.file(notesPath);
                await file.save(notes, { contentType: 'text/plain' });
            }
            session.hasNotes = true;
        }

        session.updatedAt = new Date().toISOString();
        await saveRecords(recordsData);

        res.json({ success: true, session });
    } catch (error) {
        console.error('[Server] Upload error:', error);
        res.status(500).json({ error: 'Upload failed' });
    }
});

// Get audio stream
app.get('/api/audio/:personName/:sessionId', async (req, res) => {
    try {
        const { password } = req.query;
        if (password !== PASSWORD && password?.toLowerCase() !== PASSWORD.toLowerCase()) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { personName, sessionId } = req.params;
        const safePerson = sanitizeName(personName);
        const safeSession = sanitizeName(sessionId);

        // Find session to get extension
        let audioExt = 'webm';
        let contentType = 'audio/webm';

        if (recordsData[safePerson]) {
            const session = recordsData[safePerson].find(s => s.sessionId === sessionId);
            if (session) {
                if (session.audioExt) audioExt = session.audioExt;
                if (session.audioMime) contentType = session.audioMime;
                // Fallback for legacy records or missing mime
                if (audioExt === 'mp4') contentType = 'audio/mp4';
            }
        }

        const audioPath = `${safePerson}/${safeSession}/audio.${audioExt}`;

        if (gcsBucket) {
            const file = gcsBucket.file(audioPath);
            const [exists] = await file.exists();
            if (!exists) {
                return res.status(404).json({ error: 'Audio not found' });
            }

            // Get file size for range request
            const [metadata] = await file.getMetadata();
            const fileSize = parseInt(metadata.size, 10);
            const range = req.headers.range;

            if (range) {
                const parts = range.replace(/bytes=/, "").split("-");
                const start = parseInt(parts[0], 10);
                const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
                const chunksize = (end - start) + 1;

                res.writeHead(206, {
                    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunksize,
                    'Content-Type': contentType,
                });
                file.createReadStream({ start, end }).pipe(res);
            } else {
                res.writeHead(200, {
                    'Content-Length': fileSize,
                    'Content-Type': contentType,
                    'Accept-Ranges': 'bytes', // Advertise range support
                });
                file.createReadStream().pipe(res);
            }
        } else {
            res.status(404).json({ error: 'No storage configured' });
        }
    } catch (error) {
        console.error('[Server] Audio error:', error);
        res.status(500).json({ error: 'Failed to get audio' });
    }
});

// Get notes
app.get('/api/notes/:personName/:sessionId', async (req, res) => {
    try {
        const { password } = req.query;
        if (password !== PASSWORD) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { personName, sessionId } = req.params;
        const safePerson = sanitizeName(personName);
        const safeSession = sanitizeName(sessionId);
        const notesPath = `${safePerson}/${safeSession}/notes.txt`;

        if (gcsBucket) {
            const file = gcsBucket.file(notesPath);
            const [exists] = await file.exists();
            if (!exists) {
                return res.status(404).json({ error: 'Notes not found' });
            }
            const [content] = await file.download();
            res.setHeader('Content-Type', 'text/plain');
            res.send(content.toString());
        } else {
            res.status(404).json({ error: 'No storage configured' });
        }
    } catch (error) {
        console.error('[Server] Notes error:', error);
        res.status(500).json({ error: 'Failed to get notes' });
    }
});

// Delete record
app.delete('/api/records/:personName/:sessionId', async (req, res) => {
    try {
        const { password } = req.query;
        if (password !== PASSWORD) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { personName, sessionId } = req.params;
        const safePerson = sanitizeName(personName);
        const safeSession = sanitizeName(sessionId);

        if (recordsData[safePerson]) {
            recordsData[safePerson] = recordsData[safePerson].filter(s => s.sessionId !== sessionId);
            if (recordsData[safePerson].length === 0) {
                delete recordsData[safePerson];
            }
        }

        // Delete files from GCS
        if (gcsBucket) {
            try {
                await gcsBucket.deleteFiles({ prefix: `${safePerson}/${safeSession}/` });
            } catch (e) {
                console.error('[Server] Delete files error:', e.message);
            }
        }

        await saveRecords(recordsData);
        res.json({ success: true });
    } catch (error) {
        console.error('[Server] Delete error:', error);
        res.status(500).json({ error: 'Delete failed' });
    }
});

console.log('[Server] API routes defined');

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
    const clientPath = path.join(__dirname, '../client/dist');
    console.log('[Server] Static path:', clientPath);

    if (fs.existsSync(clientPath)) {
        // 静态资源可以使用缓存
        app.use(express.static(clientPath, {
            setHeaders: (res, path) => {
                if (path.endsWith('.html')) {
                    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
                    res.setHeader('Pragma', 'no-cache');
                    res.setHeader('Expires', '0');
                }
            }
        }));

        // 所有其他路由返回 index.html，也不缓存
        app.get('*', (req, res) => {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.sendFile(path.join(clientPath, 'index.html'));
        });
    }
}

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Running on http://0.0.0.0:${PORT}`);
});
