---
title: OpenVoice V2 Studio
emoji: 🎙️
colorFrom: indigo
colorTo: violet
sdk: static
app_file: docs/index.html
pinned: false
license: mit
---

# OpenVoice V2 Cloud Studio

Run **OpenVoice V2** + **MeloTTS** in the cloud for unlimited, free voice generation across English (US, British, Australian, Indian, Default, Newest), Spanish, French, Chinese, Japanese, and Korean.

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/ayolyn/openvoice-cloud/blob/main/OpenVoice_Colab_GPU.ipynb)

**Live Studio Web UI (GitHub Pages):** https://ayolyn.github.io/openvoice-cloud/

---

## How Hosting Works for 100% Free

### 1. 24/7 Built-in Voices (GitHub Pages or Hugging Face Static Space)
Hugging Face now charges **PRO** for `Docker` and `Gradio` Spaces, while **Static Spaces stay 100% free**:
1. On **[huggingface.co/new-space](https://huggingface.co/new-space)**, select **Static → Blank → Public** and click **Create Space** (no paid plan needed).
2. Push this repository (`README.md` is configured with `sdk: static` and `app_file: docs/index.html`):
   ```bash
   git remote add space https://huggingface.co/spaces/Ayolyn/openvoice-v2
   git push space main
   ```
3. Both your Hugging Face Static Space and **GitHub Pages** (`https://ayolyn.github.io/openvoice-cloud/`) automatically default to **`hf-free`** (`https://mrfakename-melotts.hf.space`), so all **11 built-in voices work 24/7 right in your browser** with zero setup.

### 2. Unlimited Zero-Shot Voice Cloning (Upload / Microphone)
To clone custom voices without limits or paid plans, connect any of these free backends to the Studio UI:

- **Option A — Google Colab Free T4 GPU (Fastest):**
  1. Click **[Open in Colab](https://colab.research.google.com/github/ayolyn/openvoice-cloud/blob/main/OpenVoice_Colab_GPU.ipynb)**.
  2. Set **Runtime → Change runtime type → T4 GPU** and run the single cell.
  3. Click the printed auto-connected link (`https://ayolyn.github.io/openvoice-cloud/?api=https://....trycloudflare.com`).

- **Option B — GitHub Codespaces (Free Cloud VM built into GitHub):**
  1. Open **[github.com/ayolyn/openvoice-cloud](https://github.com/ayolyn/openvoice-cloud)**.
  2. Click **`<> Code` → Codespaces → Create codespace on main**.
  3. Once port `7860` opens, add `/studio/` or paste the forwarded URL into the Studio UI.

- **Option C — Local PC (Offline & Unlimited):**
  Run `start_openvoice.bat` inside `C:\Users\USER\.gemini\antigravity\scratch\OpenVoice` and open `http://127.0.0.1:7860/studio/`.

---

## REST API Endpoints (for `app.py` / Colab / Codespaces / Local)
- `GET /api/health` — Backend status, compute device, supported voices & presets
- `GET /api/voices` — List of base voices and preset reference clips
- `POST /api/tts` — Multipart form (`text`, `voice`, `speed`, `preset_ref`, optional `reference_audio` file) returning generated `audio/wav`
- `GET /studio/` — Custom Studio Web UI
- `GET /` — Gradio UI
