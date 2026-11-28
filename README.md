---
title: OpenVoice V2 Studio
emoji: 🎙️
colorFrom: indigo
colorTo: violet
sdk: docker
app_port: 7860
pinned: false
license: mit
---

# OpenVoice V2 Cloud Studio (GitHub Pages UI + Hugging Face Spaces Backend)

Run **OpenVoice V2** + **MeloTTS** in the cloud for unlimited, free voice generation and instant zero-shot voice cloning across English (US, British, Australian, Indian, Default), Spanish, French, Chinese, Japanese, and Korean.

This repository gives you **both**:
1. **A 24/7 Cloud AI Backend (`Dockerfile` + `app.py`)** ready for **Hugging Face Spaces** (Docker SDK, free CPU tier).
2. **A Custom Studio Web UI (`docs/`)** that runs on **GitHub Pages** (or at `/studio/` on your Space / local server) with built-in microphone recording, drag-and-drop reference audio cloning, speed control, and download history.

---

## Step-by-Step Cloud Deployment

### 1. Create a GitHub Repository & Push This Folder
1. Create a new repository on [GitHub](https://github.com/new) (for example, `openvoice-cloud`).
2. From this folder, push the code:
   ```bash
   git remote add origin https://github.com/YOUR-GITHUB-USERNAME/openvoice-cloud.git
   git push -u origin main
   ```
3. Enable **GitHub Pages** for the custom Web UI:
   - Open your GitHub repo -> **Settings** -> **Pages**.
   - Under **Build and deployment -> Source**, select **GitHub Actions** (the included workflow deploys `./docs` automatically).
   - Your Studio UI will go live at: `https://YOUR-GITHUB-USERNAME.github.io/openvoice-cloud/`

### 2. Deploy the Free 24/7 AI Backend on Hugging Face Spaces
1. Create a free account at [Hugging Face](https://huggingface.co/join) and open [Create a New Space](https://huggingface.co/new-space).
2. Set:
   - **Space name**: `openvoice-v2` (or any name)
   - **License**: `mit`
   - **Select the Space SDK**: **Docker** -> **Blank**
   - **Space hardware**: **CPU basic · 2 vCPU · 16 GB · FREE**
3. **Option A — Push directly from your PC:**
   - Create a Hugging Face Write Access Token at `https://huggingface.co/settings/tokens`.
   - Push this repo to your Space:
     ```bash
     git remote add space https://huggingface.co/spaces/YOUR-HF-USERNAME/openvoice-v2
     git push space main
     ```
     *(Use your Hugging Face username and the Write token as the password.)*
4. **Option B — Auto-sync whenever you push to GitHub:**
   - In your GitHub repo -> **Settings** -> **Secrets and variables** -> **Actions**, add:
     - `HF_TOKEN` (your Hugging Face Write token)
     - `HF_USERNAME` (your Hugging Face username)
     - `HF_SPACE_NAME` (your Space name, e.g. `openvoice-v2`)
   - Every push to `main` will automatically deploy to Hugging Face Spaces!

### 3. Connect Your Web UI to the Cloud Backend
Once your Hugging Face Space finishes building (~5–10 minutes on the first build), it will run at:
`https://YOUR-HF-USERNAME-openvoice-v2.hf.space`

You can now use OpenVoice anywhere in the browser:
- Open `https://YOUR-GITHUB-USERNAME.github.io/openvoice-cloud/`, paste your Space URL into the **Backend URL** bar, and click **Test Connection**.
- Or open `https://YOUR-HF-USERNAME-openvoice-v2.hf.space/studio/` directly (already pre-connected).
- Or open `https://YOUR-HF-USERNAME-openvoice-v2.hf.space/` for the classic Gradio interface.

---

## REST API Endpoints
- `GET /api/health` — Backend status, compute device, supported voices & presets
- `GET /api/voices` — List of base voices and preset reference clips
- `POST /api/tts` — Multipart form (`text`, `voice`, `speed`, `preset_ref`, optional `reference_audio` file) returning generated `audio/wav`
- `GET /studio/` — Custom Studio Web UI
- `GET /` — Gradio UI
