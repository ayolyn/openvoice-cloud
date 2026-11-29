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

# OpenVoice V2 Cloud Studio

Run **OpenVoice V2** + **MeloTTS** in the cloud for unlimited, free voice generation and instant zero-shot voice cloning across English (US, British, Australian, Indian, Default, Newest), Spanish, French, Chinese, Japanese, and Korean.

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ayolyn/openvoice-cloud/blob/main/OpenVoice_Colab_GPU.ipynb)

**Live Studio Web UI (GitHub Pages):** https://ayolyn.github.io/openvoice-cloud/

---

## Free Cloud Options (No Paid Subscription Needed)

Hugging Face now limits Docker/Gradio Spaces to PRO accounts, while GitHub Pages hosts your frontend UI for free. Choose either **100% free cloud backend** below to power unlimited voice generation:

### Option 1: GitHub Codespaces (Built Right Into GitHub — Free CPU VM)
1. Open [github.com/ayolyn/openvoice-cloud](https://github.com/ayolyn/openvoice-cloud).
2. Click the green **`<> Code`** button → **Codespaces** → **Create codespace on main**.
3. Wait for the first-time setup (`.devcontainer/setup.sh`) to finish installing OpenVoice V2 + MeloTTS (~3–5 minutes).
4. Once `app.py` starts, open the **Ports** tab in Codespaces, find port **`7860`**, set visibility to **Public** (or open directly), and open `/studio/` — or copy the forwarded `https://...-7860.app.github.dev` URL into `https://ayolyn.github.io/openvoice-cloud/`.

### Option 2: Google Colab Free T4 GPU (Fastest — Free 16 GB GPU)
1. Click the **Open In Colab** badge above:
   `https://colab.research.google.com/github/ayolyn/openvoice-cloud/blob/main/OpenVoice_Colab_GPU.ipynb`
2. Select **Runtime → Change runtime type → T4 GPU** (recommended) and click **Run** on the single cell.
3. Wait ~2–3 minutes and click the printed **Auto-connected Studio UI link** (`https://ayolyn.github.io/openvoice-cloud/?api=https://....trycloudflare.com`).

### Option 3: Local PC (Offline & Unlimited)
Run `start_openvoice.bat` inside `C:\Users\USER\.gemini\antigravity\scratch\OpenVoice` and open `http://127.0.0.1:7860/studio/`.

### Option 4: Hugging Face Spaces (Requires HF PRO)
If you have Hugging Face PRO, create a **Docker → Blank** Space at `huggingface.co/new-space` and push this repository (`Dockerfile` + `app.py` are pre-configured for port `7860`).

---

## REST API Endpoints
- `GET /api/health` — Backend status, compute device, supported voices & presets
- `GET /api/voices` — List of base voices and preset reference clips
- `POST /api/tts` — Multipart form (`text`, `voice`, `speed`, `preset_ref`, optional `reference_audio` file) returning generated `audio/wav`
- `GET /studio/` — Custom Studio Web UI
- `GET /` — Gradio UI
