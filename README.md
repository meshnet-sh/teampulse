# Team 1on1 Recorder

A secure web application for recording and managing 1on1 meeting notes with team members. Supports both text notes and audio recordings, with cloud storage integration.

## Features

- 🔒 **Password-protected** access
- 📝 **Text notes** recording
- 🎙️ **Audio recording** with browser microphone
- ☁️ **Cloud storage** ready (Google Cloud Storage)
- 📦 **Import/Export** functionality
- 🎨 **Modern, premium UI** with dark theme
- 🚀 **Cloud Run** deployment ready

## Tech Stack

- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express
- **Storage**: Local (development) / Google Cloud Storage (production)
- **Deployment**: Docker + Google Cloud Run

## Local Development

### Prerequisites

- Node.js (v20+)
- npm (v11+)

### Setup

1. **Start Backend Server**
   ```bash
   cd server
   npm install
   npm start
   ```
   Server will run on http://localhost:8080

2. **Start Frontend Dev Server**
   ```bash
   cd client
   npm install
   npm run dev
   ```
   Frontend will run on http://localhost:5173

3. **Access Application**
   - Open http://localhost:5173
   - Default password: `changeme123`

### Environment Variables

**Server** (server/.env):
```
PORT=8080
APP_PASSWORD=changeme123
NODE_ENV=development
```

**Client** (client/.env):
```
VITE_API_URL=http://localhost:8080
```

## Production Deployment (Google Cloud Run)

### Prerequisites

- Docker installed
- Google Cloud account
- gcloud CLI configured

### Build Docker Image

```bash
docker build -t team-1on1-recorder .
```

### Test Locally with Docker

```bash
docker run -p 8080:8080 -e APP_PASSWORD=yourpassword team-1on1-recorder
```

### Deploy to Cloud Run

```bash
# Authenticate
gcloud auth login

# Set project
gcloud config set project YOUR_PROJECT_ID

# Build and deploy
gcloud run deploy team-1on1-recorder \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars APP_PASSWORD=yourpassword
```

## Google Cloud Storage Integration

To enable cloud storage (for production):

1. Create a GCS bucket
2. Create a service account with Storage Admin role
3. Download service account key JSON
4. Update server/.env:
   ```
   GCS_BUCKET_NAME=your-bucket-name
   GOOGLE_APPLICATION_CREDENTIALS=./service-account-key.json
   ```

## Security Notes

- Change the default password before deploying to production
- For production, consider using OAuth/OIDC instead of simple password
- Keep service account keys secure and never commit to git

## License

MIT
