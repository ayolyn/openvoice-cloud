(() => {
  const STORAGE_KEY = "openvoice_api_url";
  const HF_MELO_BASE = "https://mrfakename-melotts.hf.space";
  const HF_CLONE_BASE = "https://kevinwang676-openvoice-v2.hf.space";
  const HF_KOKORO_BASE = "https://pendrokar-kokoro-tts.hf.space";
  const HF_FREE_MODE = "hf-free";
  const CINEMATIC_PRESET_KEY = "🎬 Cinematic Storyteller (Deep Narrator)";

  const PRESET_FILE_MAP = {
    "🎬 Cinematic Storyteller (Deep Narrator)": "resources/cinematic_storyteller.mp3",
    "Sample Voice 1 (example_reference.mp3)": "resources/example_reference.mp3",
    "Sample Voice 2 (demo_speaker0.mp3)": "resources/demo_speaker0.mp3",
    "Sample Voice 3 (demo_speaker1.mp3)": "resources/demo_speaker1.mp3",
    "Sample Voice 4 (demo_speaker2.mp3)": "resources/demo_speaker2.mp3",
  };

  const KOKORO_VOICE_MAP = {
    "🎬 Storyteller — Deep Dramatic Male (Fenrir)": "am_fenrir",
    "🎬 Storyteller — Classic Narrator Male (Adam)": "am_adam",
    "🎬 Storyteller — Warm Authoritative Male (Michael)": "am_michael",
    "🎬 Storyteller — Deep Movie Trailer Male (Onyx)": "am_onyx",
    "🎬 Storyteller — British Documentary Male (George)": "bm_george",
    "🎬 Storyteller — British Audiobook Male (Fable)": "bm_fable",
    "🎬 Storyteller — Expressive Female (Heart)": "af_heart",
    "🎬 Storyteller — Soft Whisper Female (Nicole)": "af_nicole",
  };

  const KOKORO_ENGLISH_MAP = {
    "English (US)": "am_adam",
    "English (British)": "bm_george",
    "English (Australian)": "bm_lewis",
    "English (Indian)": "am_michael",
    "English (Default)": "af_heart",
    "English (Newest)": "am_fenrir",
  };

  const HF_VOICE_MAP = {
    "English (US)": { speaker: "EN-US", lang: "EN" },
    "English (British)": { speaker: "EN-BR", lang: "EN" },
    "English (Australian)": { speaker: "EN-AU", lang: "EN" },
    "English (Indian)": { speaker: "EN_INDIA", lang: "EN" },
    "English (Default)": { speaker: "EN-Default", lang: "EN" },
    "English (Newest)": { speaker: "EN-Default", lang: "EN" },
    Spanish: { speaker: "ES", lang: "ES" },
    French: { speaker: "FR", lang: "FR" },
    Chinese: { speaker: "ZH", lang: "ZH" },
    Japanese: { speaker: "JP", lang: "JP" },
    Korean: { speaker: "KR", lang: "KR" },
  };

  const BAND_FREQS = [110, 250, 1200, 3200, 7000];

  const backendUrlInput = document.getElementById("backendUrl");
  const testConnBtn = document.getElementById("testConnBtn");
  const useHfCloudBtn = document.getElementById("useHfCloudBtn");
  const useOriginBtn = document.getElementById("useOriginBtn");
  const useLocalBtn = document.getElementById("useLocalBtn");
  const connectionPill = document.getElementById("connectionPill");
  const backendMeta = document.getElementById("backendMeta");

  const textInput = document.getElementById("textInput");
  const textStats = document.getElementById("textStats");
  const voiceSelect = document.getElementById("voiceSelect");
  const speedSlider = document.getElementById("speedSlider");
  const speedValue = document.getElementById("speedValue");
  const emotionSelect = document.getElementById("emotionSelect");
  const presetSelect = document.getElementById("presetSelect");

  const deepMatchToggle = document.getElementById("deepMatchToggle");
  const bgmToggle = document.getElementById("bgmToggle");
  const bgmVolumeRow = document.getElementById("bgmVolumeRow");
  const bgmVolume = document.getElementById("bgmVolume");
  const bgmVolumeValue = document.getElementById("bgmVolumeValue");

  const tabBtns = document.querySelectorAll(".tab-btn");
  const panels = {
    builtin: document.getElementById("panelBuiltin"),
    preset: document.getElementById("panelPreset"),
    custom: document.getElementById("panelCustom"),
  };

  const dropZone = document.getElementById("dropZone");
  const refFileInput = document.getElementById("refFileInput");
  const browseFileBtn = document.getElementById("browseFileBtn");
  const recordBtn = document.getElementById("recordBtn");
  const recordTimer = document.getElementById("recordTimer");
  const clearRefBtn = document.getElementById("clearRefBtn");
  const refPreviewWrap = document.getElementById("refPreviewWrap");
  const refFileName = document.getElementById("refFileName");
  const refPreviewAudio = document.getElementById("refPreviewAudio");

  const generateBtn = document.getElementById("generateBtn");
  const generateSpinner = document.getElementById("generateSpinner");
  const generateBtnText = document.getElementById("generateBtnText");
  const stopGenBtn = document.getElementById("stopGenBtn");
  const errorBox = document.getElementById("errorBox");

  const latestResult = document.getElementById("latestResult");
  const activePlayerWrap = document.getElementById("activePlayerWrap");
  const activeTitle = document.getElementById("activeTitle");
  const activeDetails = document.getElementById("activeDetails");
  const outputAudio = document.getElementById("outputAudio");
  const downloadBtn = document.getElementById("downloadBtn");
  const historyList = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");

  const guideModal = document.getElementById("guideModal");
  const openGuideBtn = document.getElementById("openGuideBtn");
  const closeGuideBtn = document.getElementById("closeGuideBtn");
  const modalBackdrop = guideModal.querySelector(".modal-backdrop");

  let activeMode = "preset";
  let cancelRequested = false;
  let customAudioBlob = null;
  let customAudioFilename = null;
  let customPreviewUrl = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordedChunks = [];
  let timerInterval = null;
  let recordSeconds = 0;
  let userTouchedBgm = false;
  let sharedAudioCtx = null;
  let cachedAmbienceBuffer = null;
  const sessionHistory = [];

  function normalizeBaseUrl(raw) {
    return (raw || "").trim().replace(/\/+$/, "");
  }

  function isHfFreeBackend(baseUrl) {
    return baseUrl === HF_FREE_MODE || baseUrl === HF_MELO_BASE;
  }

  function detectInitialBackendUrl() {
    const queryApi = new URLSearchParams(window.location.search).get("api");
    if (queryApi) {
      return normalizeBaseUrl(queryApi);
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return normalizeBaseUrl(saved);
    }
    const isHttp = window.location.protocol.startsWith("http");
    const host = window.location.hostname;
    const isStaticCloudHost = host.endsWith("github.io") || host.endsWith("hf.space");
    if (isHttp && !isStaticCloudHost) {
      return normalizeBaseUrl(window.location.origin);
    }
    return HF_FREE_MODE;
  }

  function setStatus(text, kind) {
    connectionPill.textContent = text;
    connectionPill.className = "status-pill";
    if (kind === "ok") connectionPill.classList.add("status-ok");
    else if (kind === "err") connectionPill.classList.add("status-err");
    else if (kind === "warn") connectionPill.classList.add("status-warn");
  }

  function showError(msg) {
    if (!msg) {
      errorBox.classList.add("hidden");
      errorBox.textContent = "";
      return;
    }
    errorBox.textContent = msg;
    errorBox.classList.remove("hidden");
  }

  function updateTextStats() {
    const val = textInput.value.trim();
    const chars = textInput.value.length;
    const words = val ? val.split(/\s+/).length : 0;
    textStats.textContent = `${chars} chars · ${words} words`;
  }

  function syncBgmUi() {
    if (!bgmToggle || !bgmVolumeRow) return;
    bgmVolumeRow.classList.toggle("hidden", !bgmToggle.checked);
    if (bgmVolume && bgmVolumeValue) {
      bgmVolumeValue.textContent = `${Math.round(Number(bgmVolume.value) * 100)}%`;
    }
  }

  function maybeAutoEnableCinematicBgm() {
    if (!userTouchedBgm && activeMode === "preset" && presetSelect.value === CINEMATIC_PRESET_KEY) {
      bgmToggle.checked = true;
      syncBgmUi();
    }
  }

  function setActiveMode(mode) {
    activeMode = mode;
    tabBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === mode));
    Object.entries(panels).forEach(([key, panel]) => {
      panel.classList.toggle("active", key === mode);
    });
    maybeAutoEnableCinematicBgm();
  }

  function setReferenceClip(blob, filename) {
    if (customPreviewUrl) {
      URL.revokeObjectURL(customPreviewUrl);
    }
    customAudioBlob = blob;
    customAudioFilename = filename;
    customPreviewUrl = URL.createObjectURL(blob);
    refFileName.textContent = filename;
    refPreviewAudio.src = customPreviewUrl;
    refPreviewWrap.classList.remove("hidden");
    clearRefBtn.classList.remove("hidden");
  }

  function clearReferenceClip() {
    if (customPreviewUrl) {
      URL.revokeObjectURL(customPreviewUrl);
      customPreviewUrl = null;
    }
    customAudioBlob = null;
    customAudioFilename = null;
    refFileInput.value = "";
    refPreviewAudio.removeAttribute("src");
    refPreviewWrap.classList.add("hidden");
    clearRefBtn.classList.add("hidden");
    recordTimer.textContent = "00:00";
  }

  function getAudioContext() {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      sharedAudioCtx = new Ctx();
    }
    return sharedAudioCtx;
  }

  function encodeWavFromAudioBuffer(audioBuffer) {
    const numChannels = Math.min(2, audioBuffer.numberOfChannels || 1);
    const sampleRate = audioBuffer.sampleRate;
    const numFrames = audioBuffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = numFrames * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, dataSize, true);

    const channels = [];
    for (let ch = 0; ch < numChannels; ch += 1) {
      channels.push(audioBuffer.getChannelData(ch));
    }

    let offset = 44;
    for (let i = 0; i < numFrames; i += 1) {
      for (let ch = 0; ch < numChannels; ch += 1) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function encodeMonoFloat32Wav(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i += 1) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function biquadBandRms(samples, sr, centerFreq, qVal = 1.4) {
    const w0 = (2 * Math.PI * centerFreq) / sr;
    if (w0 >= Math.PI * 0.95) return 1e-6;
    const alpha = Math.sin(w0) / (2 * qVal);
    const b0 = alpha;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w0);
    const a2 = 1 - alpha;
    const nb0 = b0 / a0;
    const nb2 = b2 / a0;
    const na1 = a1 / a0;
    const na2 = a2 / a0;

    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    let sumSq = 0;
    const limit = Math.min(samples.length, sr * 12);
    for (let i = 0; i < limit; i += 1) {
      const x0 = samples[i];
      const y0 = nb0 * x0 + nb2 * x2 - na1 * y1 - na2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
      sumSq += y0 * y0;
    }
    return Math.sqrt(sumSq / Math.max(1, limit)) + 1e-8;
  }

  function measureFiveBandProfile(samples, sr) {
    const raw = BAND_FREQS.map((f) => biquadBandRms(samples, sr, f));
    const total = raw.reduce((a, b) => a + b, 0) + 1e-8;
    return raw.map((v) => v / total);
  }

  function estimateMedianF0(samples, sr) {
    const stride = sr > 24000 ? 2 : 1;
    const effSr = sr / stride;
    const decimatedLen = Math.floor(Math.min(samples.length, sr * 14) / stride);
    if (decimatedLen < effSr * 0.2) {
      return { medianF0: 0, voicedFrames: 0 };
    }

    const mono = new Float32Array(decimatedLen);
    for (let i = 0; i < decimatedLen; i += 1) {
      mono[i] = samples[i * stride];
    }

    const frameLen = Math.floor(effSr * 0.04);
    const hop = Math.floor(effSr * 0.025);
    const minLag = Math.max(2, Math.floor(effSr / 290));
    const maxLag = Math.min(frameLen - 2, Math.floor(effSr / 68));
    const f0List = [];

    for (let start = 0; start + frameLen < decimatedLen; start += hop) {
      let energy = 0;
      for (let i = 0; i < frameLen; i += 1) {
        const s = mono[start + i];
        energy += s * s;
      }
      const rms = Math.sqrt(energy / frameLen);
      if (rms < 0.015) continue;

      let bestLag = -1;
      let bestCorr = 0;
      for (let lag = minLag; lag <= maxLag; lag += 1) {
        let dot = 0;
        let normA = 0;
        let normB = 0;
        const span = frameLen - lag;
        for (let i = 0; i < span; i += 2) {
          const a = mono[start + i];
          const b = mono[start + i + lag];
          dot += a * b;
          normA += a * a;
          normB += b * b;
        }
        const corr = dot / (Math.sqrt(normA * normB) + 1e-9);
        if (corr > bestCorr) {
          bestCorr = corr;
          bestLag = lag;
        }
      }

      if (bestCorr > 0.52 && bestLag > 0) {
        f0List.push(effSr / bestLag);
      }
    }

    if (f0List.length < 4) {
      return { medianF0: 0, voicedFrames: f0List.length };
    }
    f0List.sort((a, b) => a - b);
    return {
      medianF0: f0List[Math.floor(f0List.length / 2)],
      voicedFrames: f0List.length,
    };
  }

  function extractCleanestSpeechWindow(mono, sr, targetSec = 12) {
    const winLen = Math.floor(sr * targetSec);
    if (mono.length <= Math.floor(sr * 15)) {
      return mono;
    }

    const step = Math.floor(sr * 1.0);
    let bestStart = 0;
    let bestScore = -Infinity;

    for (let start = 0; start + winLen <= mono.length; start += step) {
      let sumSq = 0;
      let peak = 0;
      let screamSamples = 0;
      let activeFrames = 0;
      const subHop = Math.floor(sr * 0.1);

      for (let pos = start; pos + subHop <= start + winLen; pos += subHop) {
        let frameSq = 0;
        let framePeak = 0;
        for (let k = 0; k < subHop; k += 4) {
          const v = Math.abs(mono[pos + k]);
          frameSq += v * v;
          if (v > framePeak) framePeak = v;
        }
        const frameRms = Math.sqrt(frameSq / (subHop / 4));
        sumSq += frameSq / (subHop / 4);
        if (framePeak > peak) peak = framePeak;
        if (frameRms > 0.02 && frameRms < 0.35) activeFrames += 1;
        if (framePeak > 0.92) screamSamples += 1;
      }

      const avgRms = Math.sqrt(sumSq / Math.max(1, targetSec * 10));
      const crest = peak / (avgRms + 1e-6);
      const score = activeFrames * 1.5 - screamSamples * 8.0 - Math.max(0, crest - 6.5) * 4.0;
      if (score > bestScore) {
        bestScore = score;
        bestStart = start;
      }
    }

    return mono.slice(bestStart, bestStart + winLen);
  }

  async function prepareReferenceAndProfile(blob, filename) {
    try {
      const ctx = getAudioContext();
      const arr = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      const sr = decoded.sampleRate;
      const ch0 = decoded.getChannelData(0);
      const ch1 = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : null;
      const mono = new Float32Array(decoded.length);
      for (let i = 0; i < decoded.length; i += 1) {
        mono[i] = ch1 ? 0.5 * (ch0[i] + ch1[i]) : ch0[i];
      }

      const slice = extractCleanestSpeechWindow(mono, sr, 12);

      // Run 85 Hz high-pass filter + normalize in OfflineAudioContext
      const offCtx = new OfflineAudioContext(1, slice.length, sr);
      const srcBuf = offCtx.createBuffer(1, slice.length, sr);
      srcBuf.copyToChannel(slice, 0);
      const srcNode = offCtx.createBufferSource();
      srcNode.buffer = srcBuf;

      const hp = offCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 85;
      hp.Q.value = 0.707;

      srcNode.connect(hp);
      hp.connect(offCtx.destination);
      srcNode.start(0);

      const rendered = await offCtx.startRendering();
      const cleanedSamples = rendered.getChannelData(0);
      let peak = 1e-6;
      for (let i = 0; i < cleanedSamples.length; i += 1) {
        const a = Math.abs(cleanedSamples[i]);
        if (a > peak) peak = a;
      }
      const normScale = 0.9 / peak;
      for (let i = 0; i < cleanedSamples.length; i += 1) {
        cleanedSamples[i] *= normScale;
      }

      const { medianF0 } = estimateMedianF0(cleanedSamples, sr);
      const bandProfile = measureFiveBandProfile(cleanedSamples, sr);
      const cleanedWavBlob = encodeMonoFloat32Wav(cleanedSamples, sr);
      const baseName = (filename || "reference").replace(/\.[^.]+$/, "");

      return {
        cleanedBlob: cleanedWavBlob,
        cleanedFilename: `${baseName}_clean.wav`,
        medianF0,
        bandProfile,
        duration: decoded.duration,
      };
    } catch (_) {
      return {
        cleanedBlob: blob,
        cleanedFilename: filename || "reference.mp3",
        medianF0: 0,
        bandProfile: null,
        duration: 0,
      };
    }
  }

  async function masterVoiceWithProfile(voiceBlob, refProfile) {
    if (!refProfile || !refProfile.bandProfile) {
      return voiceBlob;
    }
    try {
      const ctx = getAudioContext();
      const decoded = await ctx.decodeAudioData(await voiceBlob.arrayBuffer());
      const sr = decoded.sampleRate;
      const ch0 = decoded.getChannelData(0);
      const { medianF0: genF0 } = estimateMedianF0(ch0, sr);
      const genBands = measureFiveBandProfile(ch0, sr);

      let rate = 1.0;
      if (refProfile.medianF0 > 65 && genF0 > 65) {
        const ratio = refProfile.medianF0 / genF0;
        // Keep tempo/pitch shift gentle so voice remains completely natural
        if (ratio < 0.98 || ratio > 1.02) {
          rate = Math.max(0.92, Math.min(1.08, ratio));
        }
      }

      const outLen = Math.max(1, Math.ceil(decoded.length / rate));
      const offCtx = new OfflineAudioContext(decoded.numberOfChannels, outLen, sr);
      const src = offCtx.createBufferSource();
      src.buffer = decoded;
      src.playbackRate.value = rate;

      const hp = offCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 70;

      let prevNode = hp;
      src.connect(hp);

      BAND_FREQS.forEach((freq, idx) => {
        const eq = offCtx.createBiquadFilter();
        eq.type = "peaking";
        eq.frequency.value = freq;
        eq.Q.value = 1.1;
        const dbDiff = 20 * Math.log10((refProfile.bandProfile[idx] + 1e-6) / (genBands[idx] + 1e-6));
        let gainDb = Math.max(-4.5, Math.min(5.5, dbDiff * 0.65));
        if (idx === 0 && refProfile.medianF0 > 0 && refProfile.medianF0 < 150) {
          gainDb = Math.min(6.0, gainDb + 2.0);
        }
        eq.gain.value = gainDb;
        prevNode.connect(eq);
        prevNode = eq;
      });

      const comp = offCtx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 16;
      comp.ratio.value = 3.0;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;

      prevNode.connect(comp);
      comp.connect(offCtx.destination);
      src.start(0);

      const rendered = await offCtx.startRendering();
      return encodeWavFromAudioBuffer(rendered);
    } catch (_) {
      return voiceBlob;
    }
  }

  async function loadAmbienceBuffer() {
    if (cachedAmbienceBuffer) {
      return cachedAmbienceBuffer;
    }
    const res = await fetch("resources/cinematic_ambience.mp3");
    if (!res.ok) {
      throw new Error(`Could not load cinematic ambience track (HTTP ${res.status})`);
    }
    const ctx = getAudioContext();
    cachedAmbienceBuffer = await ctx.decodeAudioData(await res.arrayBuffer());
    return cachedAmbienceBuffer;
  }

  async function mixCinematicAmbience(voiceBlob, bgmVol) {
    const ctx = getAudioContext();
    const voiceBuf = await ctx.decodeAudioData(await voiceBlob.arrayBuffer());
    const bgmBuf = await loadAmbienceBuffer();

    const sr = voiceBuf.sampleRate;
    const introPad = 0.25;
    const outroTail = 1.25;
    const totalDuration = introPad + voiceBuf.duration + outroTail;
    const totalFrames = Math.ceil(totalDuration * sr);

    const offCtx = new OfflineAudioContext(2, totalFrames, sr);

    // Voice layer (centered cleanly in stereo field)
    const vSrc = offCtx.createBufferSource();
    vSrc.buffer = voiceBuf;
    const vGain = offCtx.createGain();
    vGain.gain.value = 0.96;
    vSrc.connect(vGain);
    vGain.connect(offCtx.destination);
    vSrc.start(introPad);

    // Looping dark cinematic ambience bed with ducking & smooth outro fade
    const bSrc = offCtx.createBufferSource();
    bSrc.buffer = bgmBuf;
    bSrc.loop = true;

    const bGain = offCtx.createGain();
    const baseLevel = Math.max(0.03, Math.min(0.7, Number(bgmVol) || 0.22));
    bGain.gain.setValueAtTime(0.0001, 0);
    bGain.gain.linearRampToValueAtTime(baseLevel, 0.35);
    bGain.gain.setValueAtTime(baseLevel * 0.85, introPad + 0.15);
    bGain.gain.setValueAtTime(baseLevel * 0.85, introPad + voiceBuf.duration);
    bGain.gain.linearRampToValueAtTime(baseLevel * 1.1, introPad + voiceBuf.duration + 0.25);
    bGain.gain.exponentialRampToValueAtTime(0.0001, totalDuration);

    bSrc.connect(bGain);
    bGain.connect(offCtx.destination);
    bSrc.start(0);
    bSrc.stop(totalDuration);

    const rendered = await offCtx.startRendering();
    return encodeWavFromAudioBuffer(rendered);
  }

  async function testConnection() {
    const baseUrl = normalizeBaseUrl(backendUrlInput.value);
    if (!baseUrl) {
      setStatus("No URL", "warn");
      backendMeta.textContent = "Enter hf-free, your Colab/Codespaces URL, or http://127.0.0.1:7860.";
      return false;
    }

    localStorage.setItem(STORAGE_KEY, baseUrl);
    setStatus("Checking...", "warn");

    if (isHfFreeBackend(baseUrl)) {
      try {
        const res = await fetch(`${HF_MELO_BASE}/config`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        setStatus("Connected (HF Free Cloud 24/7)", "ok");
        backendMeta.textContent =
          "Connected to Free 24/7 Hugging Face Cloud (MeloTTS + Kokoro Storyteller + OpenVoice V2 Cloner) — all voices, cloning, and cinematic BGM are ready!";
        return true;
      } catch (err) {
        setStatus("HF Cloud Unreachable", "err");
        backendMeta.textContent = `Could not reach ${HF_MELO_BASE} (${err.message}).`;
        return false;
      }
    }

    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setStatus(`Connected (${data.device || "cpu"})`, "ok");
      backendMeta.textContent = `Backend online at ${baseUrl} · ${data.voices?.length || 11} voices ready.`;

      if (Array.isArray(data.presets) && data.presets.length > 0) {
        const current = presetSelect.value;
        presetSelect.innerHTML = "";
        data.presets.forEach((preset) => {
          const opt = document.createElement("option");
          opt.value = preset;
          opt.textContent = preset;
          presetSelect.appendChild(opt);
        });
        if (data.presets.includes(current)) {
          presetSelect.value = current;
        }
      }
      return true;
    } catch (err) {
      setStatus("Offline / Sleeping", "err");
      backendMeta.textContent = `Could not reach ${baseUrl}/api/health (${err.message}). If using a Colab/Codespaces link, make sure the server is running.`;
      return false;
    }
  }

  function formatDuration(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  async function toggleRecording() {
    showError("");
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError("Microphone recording requires HTTPS or localhost in your browser.");
      return;
    }

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunks = [];
      recordSeconds = 0;
      recordTimer.textContent = "00:00";

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "";
      mediaRecorder = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunks.push(ev.data);
        }
      };

      mediaRecorder.onstop = () => {
        clearInterval(timerInterval);
        timerInterval = null;
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
        }
        recordBtn.classList.remove("recording");
        recordBtn.textContent = "🎤 Record Microphone";

        const outType = mediaRecorder.mimeType || "audio/webm";
        const ext = outType.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(recordedChunks, { type: outType });
        setReferenceClip(blob, `mic_recording_${Date.now()}.${ext}`);
      };

      mediaRecorder.start();
      recordBtn.classList.add("recording");
      recordBtn.textContent = "⏹ Stop Recording";
      timerInterval = setInterval(() => {
        recordSeconds += 1;
        recordTimer.textContent = formatDuration(recordSeconds);
      }, 1000);
    } catch (err) {
      showError(`Microphone access error: ${err.message}`);
    }
  }

  function renderHistory() {
    historyList.innerHTML = "";
    if (sessionHistory.length === 0) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = "No clips generated in this session yet.";
      historyList.appendChild(li);
      return;
    }

    sessionHistory.forEach((item) => {
      const li = document.createElement("li");
      li.className = "history-item";

      const top = document.createElement("div");
      top.className = "history-top";

      const title = document.createElement("span");
      title.className = "history-title";
      title.textContent = item.label;

      const actions = document.createElement("div");
      actions.style.display = "flex";
      actions.style.gap = "6px";

      const playBtn = document.createElement("button");
      playBtn.className = "btn btn-ghost btn-sm";
      playBtn.type = "button";
      playBtn.textContent = "▶ Play";
      playBtn.addEventListener("click", () => activateOutput(item));

      const dl = document.createElement("a");
      dl.className = "btn btn-ghost btn-sm";
      dl.href = item.url;
      dl.download = item.filename;
      dl.textContent = "⬇️";

      actions.appendChild(playBtn);
      actions.appendChild(dl);
      top.appendChild(title);
      top.appendChild(actions);

      const snippet = document.createElement("p");
      snippet.className = "history-text";
      snippet.textContent = item.text;

      li.appendChild(top);
      li.appendChild(snippet);
      historyList.appendChild(li);
    });
  }

  function activateOutput(item) {
    latestResult.classList.add("hidden");
    activePlayerWrap.classList.remove("hidden");
    activeTitle.textContent = item.label;
    activeDetails.textContent = `${item.voice} · ${item.speed}x · ${item.timestamp}`;
    outputAudio.src = item.url;
    downloadBtn.href = item.url;
    downloadBtn.download = item.filename;
    outputAudio.play().catch(() => {});
  }

  function parseGradioSseResult(sseText, label) {
    let currentEvent = "";
    let completeData = null;
    let errorData = null;
    for (const rawLine of sseText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        const payload = line.slice(5).trim();
        if (currentEvent === "complete") {
          completeData = JSON.parse(payload);
        } else if (currentEvent === "error") {
          errorData = payload;
        }
      }
    }
    if (errorData !== null) {
      throw new Error(`${label} error: ${errorData}`);
    }
    return completeData;
  }

  async function generateViaHfFreeCloud(text, voiceLabel, speed) {
    const mapping = HF_VOICE_MAP[voiceLabel] || HF_VOICE_MAP["English (US)"];
    const startRes = await fetch(`${HF_MELO_BASE}/gradio_api/call/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [text, mapping.speaker, Number(speed), mapping.lang],
      }),
    });
    if (!startRes.ok) {
      throw new Error(`HF Cloud returned HTTP ${startRes.status}`);
    }
    const { event_id: eventId } = await startRes.json();
    if (!eventId) {
      throw new Error("HF Cloud did not return an event ID.");
    }

    const sseRes = await fetch(`${HF_MELO_BASE}/gradio_api/call/generate/${eventId}`);
    if (!sseRes.ok) {
      throw new Error(`HF Cloud stream returned HTTP ${sseRes.status}`);
    }
    const completeData = parseGradioSseResult(await sseRes.text(), "HF Cloud");
    const audioInfo = Array.isArray(completeData) ? completeData[0] : null;
    if (!audioInfo || (!audioInfo.url && !audioInfo.path)) {
      throw new Error("HF Cloud completed without returning audio.");
    }

    const audioUrl = audioInfo.url || `${HF_MELO_BASE}/gradio_api/file=${audioInfo.path}`;
    const audioRes = await fetch(audioUrl);
    if (!audioRes.ok) {
      throw new Error(`Failed to fetch generated audio (HTTP ${audioRes.status})`);
    }
    return audioRes.blob();
  }

  async function generateViaKokoroCloud(text, kokoroVoiceId, speed) {
    const startRes = await fetch(`${HF_KOKORO_BASE}/gradio_api/call/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [text, kokoroVoiceId, Number(speed)],
      }),
    });
    if (!startRes.ok) {
      throw new Error(`Kokoro Studio returned HTTP ${startRes.status}`);
    }
    const { event_id: eventId } = await startRes.json();
    if (!eventId) {
      throw new Error("Kokoro Studio did not return an event ID.");
    }

    const sseRes = await fetch(`${HF_KOKORO_BASE}/gradio_api/call/predict/${eventId}`);
    if (!sseRes.ok) {
      throw new Error(`Kokoro Studio stream returned HTTP ${sseRes.status}`);
    }
    const completeData = parseGradioSseResult(await sseRes.text(), "Kokoro Studio");
    const audioInfo = Array.isArray(completeData) ? completeData[0] : null;
    if (!audioInfo || (!audioInfo.url && !audioInfo.path)) {
      throw new Error("Kokoro Studio completed without returning audio.");
    }

    const audioUrl = audioInfo.url || `${HF_KOKORO_BASE}/gradio_api/file=${audioInfo.path}`;
    const audioRes = await fetch(audioUrl);
    if (!audioRes.ok) {
      throw new Error(`Failed to fetch Kokoro audio (HTTP ${audioRes.status})`);
    }
    return audioRes.blob();
  }

  async function uploadRefToOpenVoiceSpace(refBlob, refFilename) {
    const uploadFd = new FormData();
    uploadFd.append("files", refBlob, refFilename || "reference.wav");

    const upRes = await fetch(`${HF_CLONE_BASE}/upload`, {
      method: "POST",
      body: uploadFd,
    });
    if (!upRes.ok) {
      throw new Error(`Reference audio upload failed (HTTP ${upRes.status})`);
    }
    const uploadedPaths = await upRes.json();
    const serverPath = Array.isArray(uploadedPaths) ? uploadedPaths[0] : null;
    if (!serverPath) {
      throw new Error("Voice cloner did not return an uploaded file path.");
    }
    return { name: serverPath, data: null, is_file: true };
  }

  async function generateCloneViaHfFreeCloud(text, voiceLabel, emotionStyle, refBlob, refFilename, cachedFileObj = null) {
    const fileObj = cachedFileObj || (await uploadRefToOpenVoiceSpace(refBlob, refFilename));
    let fnIndex = 0;
    let payloadData = [text, fileObj, emotionStyle || "default"];

    if (voiceLabel === "Chinese") {
      fnIndex = 1;
      payloadData = [text, fileObj];
    } else if (voiceLabel === "French") {
      fnIndex = 2;
      payloadData = [text, fileObj, "法语 (法国)-Denise-女"];
    } else if (voiceLabel === "Japanese") {
      fnIndex = 2;
      payloadData = [text, fileObj, "日语 (日本)-Nanami-女"];
    } else if (voiceLabel === "Korean") {
      fnIndex = 2;
      payloadData = [text, fileObj, "韩语 (韩国)-Sun-Hi-女"];
    }

    const predRes = await fetch(`${HF_CLONE_BASE}/run/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fn_index: fnIndex, data: payloadData }),
    });
    if (!predRes.ok) {
      throw new Error(`Voice cloning server returned HTTP ${predRes.status}`);
    }
    const predJson = await predRes.json();
    if (predJson.error) {
      throw new Error(`Voice cloning error: ${predJson.error}`);
    }
    const outInfo = Array.isArray(predJson.data) ? predJson.data[0] : null;
    if (!outInfo || !outInfo.name) {
      throw new Error("Voice cloner completed without returning audio.");
    }

    const wavRes = await fetch(`${HF_CLONE_BASE}/file=${outInfo.name}`);
    if (!wavRes.ok) {
      throw new Error(`Failed to download cloned audio (HTTP ${wavRes.status})`);
    }
    return wavRes.blob();
  }

  function splitTextIntoSentenceChunks(text, maxChars = 220) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];

    const rawSentences = clean.split(/(?<=[.!?。！？;；])\s+/);
    const atomicPieces = [];

    const pushWrappedWords = (segment) => {
      if (segment.length <= maxChars) {
        atomicPieces.push(segment);
        return;
      }
      const words = segment.split(/\s+/);
      let cur = "";
      for (const word of words) {
        if (!cur) {
          cur = word;
        } else if (cur.length + 1 + word.length <= maxChars) {
          cur += ` ${word}`;
        } else {
          atomicPieces.push(cur);
          cur = word;
        }
      }
      if (cur) atomicPieces.push(cur);
    };

    for (const sentence of rawSentences) {
      const s = sentence.trim();
      if (!s) continue;
      if (s.length <= maxChars) {
        atomicPieces.push(s);
      } else {
        const clauses = s.split(/(?<=[,，:：—\-])\s+/);
        for (const clause of clauses) {
          const c = clause.trim();
          if (c) pushWrappedWords(c);
        }
      }
    }

    const chunks = [];
    let current = "";
    for (const piece of atomicPieces) {
      if (!current) {
        current = piece;
      } else if (current.length + 1 + piece.length <= maxChars) {
        current += ` ${piece}`;
      } else {
        chunks.push(current);
        current = piece;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  async function concatenateAudioBlobs(blobs, pauseSec = 0.14) {
    if (blobs.length === 1) {
      return blobs[0];
    }
    const ctx = getAudioContext();
    const decodedBuffers = [];
    for (const blob of blobs) {
      decodedBuffers.push(await ctx.decodeAudioData(await blob.arrayBuffer()));
    }

    const targetSr = decodedBuffers[0].sampleRate;
    let maxChannels = 1;
    let totalDuration = 0;
    for (let i = 0; i < decodedBuffers.length; i += 1) {
      const buf = decodedBuffers[i];
      if (buf.numberOfChannels > maxChannels) maxChannels = Math.min(2, buf.numberOfChannels);
      totalDuration += buf.duration + (i < decodedBuffers.length - 1 ? pauseSec : 0);
    }

    const totalFrames = Math.max(1, Math.ceil(totalDuration * targetSr));
    const offCtx = new OfflineAudioContext(maxChannels, totalFrames, targetSr);
    let cursor = 0;
    for (let i = 0; i < decodedBuffers.length; i += 1) {
      const buf = decodedBuffers[i];
      const src = offCtx.createBufferSource();
      src.buffer = buf;
      src.connect(offCtx.destination);
      src.start(cursor);
      cursor += buf.duration + pauseSec;
    }

    const rendered = await offCtx.startRendering();
    return encodeWavFromAudioBuffer(rendered);
  }

  async function synthesizeChunks(chunks, synthOneFn, concurrency = 2) {
    cancelRequested = false;
    if (chunks.length > 1 && stopGenBtn) {
      stopGenBtn.disabled = false;
      stopGenBtn.textContent = "⏹ Stop & Keep Audio So Far";
      stopGenBtn.classList.remove("hidden");
    }

    const results = new Array(chunks.length).fill(null);
    let doneCount = 0;
    let firstError = null;

    const synthWithRetry = async (chunkText, idx) => {
      let lastErr = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          return await synthOneFn(chunkText, idx);
        } catch (err) {
          lastErr = err;
          if (attempt < 3 && !cancelRequested) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
      throw lastErr;
    };

    try {
      for (let i = 0; i < chunks.length; i += concurrency) {
        if (cancelRequested) break;
        const batchIndices = [];
        for (let j = i; j < Math.min(i + concurrency, chunks.length); j += 1) {
          batchIndices.push(j);
        }

        await Promise.all(
          batchIndices.map(async (idx) => {
            try {
              const blob = await synthWithRetry(chunks[idx], idx);
              results[idx] = blob;
              doneCount += 1;
              const pct = Math.round((doneCount / chunks.length) * 100);
              generateBtnText.textContent =
                chunks.length > 1
                  ? `Synthesizing Part ${doneCount} / ${chunks.length} (${pct}%)...`
                  : "Generating Speech...";
            } catch (err) {
              if (!firstError) firstError = err;
              cancelRequested = true;
            }
          })
        );
      }
    } finally {
      if (stopGenBtn) {
        stopGenBtn.classList.add("hidden");
      }
    }

    const completed = [];
    for (let i = 0; i < results.length; i += 1) {
      if (results[i]) completed.push(results[i]);
      else break;
    }
    if (completed.length === 0) {
      throw firstError || new Error("Generation cancelled before the first segment finished.");
    }
    return {
      wavBlob: await concatenateAudioBlobs(completed, 0.14),
      completedCount: completed.length,
      totalCount: chunks.length,
    };
  }

  function pickClosestDeepKokoroVoice(medianF0, requestedVoice) {
    if (KOKORO_VOICE_MAP[requestedVoice]) {
      return KOKORO_VOICE_MAP[requestedVoice];
    }
    if (requestedVoice === "English (British)") {
      return "bm_george";
    }
    if (medianF0 > 0 && medianF0 < 100) return "am_onyx";
    if (medianF0 >= 100 && medianF0 < 116) return "am_michael";
    if (medianF0 >= 116 && medianF0 < 126) return "am_adam";
    return "am_fenrir";
  }

  async function generateSpeech() {
    showError("");
    const baseUrl = normalizeBaseUrl(backendUrlInput.value);
    const text = textInput.value.trim();

    if (!baseUrl) {
      showError("Please enter a valid AI Backend URL first.");
      return;
    }
    if (!text) {
      showError("Please enter some text to generate speech.");
      return;
    }
    if (activeMode === "custom" && !customAudioBlob) {
      showError("Please upload an audio clip or record your microphone first.");
      return;
    }

    localStorage.setItem(STORAGE_KEY, baseUrl);

    generateBtn.disabled = true;
    generateSpinner.classList.remove("hidden");
    generateBtnText.textContent =
      activeMode === "builtin" ? "Preparing Speech..." : "Analyzing Reference & Preparing Voice...";

    let partialNote = "";

    try {
      let wavBlob;
      let refProfile = null;
      const voiceVal = voiceSelect.value;
      const isEnglishOrStoryteller = !["Chinese", "French", "Japanese", "Korean"].includes(voiceVal);

      if (activeMode !== "builtin") {
        let rawRefBlob;
        let rawRefName;
        if (activeMode === "preset") {
          const presetPath = PRESET_FILE_MAP[presetSelect.value];
          if (!presetPath) {
            throw new Error("Selected preset sample audio was not found.");
          }
          const presetRes = await fetch(presetPath);
          if (!presetRes.ok) {
            throw new Error(`Could not load preset clip ${presetPath} (HTTP ${presetRes.status})`);
          }
          rawRefBlob = await presetRes.blob();
          rawRefName = presetPath.split("/").pop();
        } else {
          rawRefBlob = customAudioBlob;
          rawRefName = customAudioFilename || "reference.mp3";
        }
        refProfile = await prepareReferenceAndProfile(rawRefBlob, rawRefName);
      }

      if (isHfFreeBackend(baseUrl)) {
        const chunks = splitTextIntoSentenceChunks(text, 280);
        if (chunks.length === 0) {
          throw new Error("Please enter readable text to synthesize.");
        }

        let chunkSynthFn;
        let concurrency = 2;

        if (activeMode === "builtin") {
          const kokoroVoice = KOKORO_VOICE_MAP[voiceVal] || KOKORO_ENGLISH_MAP[voiceVal];
          if (kokoroVoice) {
            chunkSynthFn = (chunkText) =>
              generateViaKokoroCloud(chunkText, kokoroVoice, speedSlider.value);
          } else {
            concurrency = 1;
            chunkSynthFn = async (chunkText) => {
              try {
                return await generateViaHfFreeCloud(chunkText, voiceVal, speedSlider.value);
              } catch (_) {
                return generateViaKokoroCloud(chunkText, "am_adam", speedSlider.value);
              }
            };
          }
        } else {
          const isCinematicPreset =
            activeMode === "preset" && presetSelect.value === CINEMATIC_PRESET_KEY;
          const isDeepMaleRef = refProfile && refProfile.medianF0 > 55 && refProfile.medianF0 < 155;

          if (isEnglishOrStoryteller && (isCinematicPreset || isDeepMaleRef || KOKORO_VOICE_MAP[voiceVal])) {
            const targetKokoro = pickClosestDeepKokoroVoice(
              refProfile ? refProfile.medianF0 : 119,
              voiceVal
            );
            chunkSynthFn = async (chunkText) => {
              try {
                return await generateViaKokoroCloud(chunkText, targetKokoro, speedSlider.value);
              } catch (_) {
                return generateCloneViaHfFreeCloud(
                  chunkText,
                  voiceVal,
                  emotionSelect ? emotionSelect.value : "default",
                  refProfile.cleanedBlob,
                  refProfile.cleanedFilename
                );
              }
            };
          } else {
            concurrency = 1;
            const cachedUpload = await uploadRefToOpenVoiceSpace(
              refProfile.cleanedBlob,
              refProfile.cleanedFilename
            );
            chunkSynthFn = (chunkText) =>
              generateCloneViaHfFreeCloud(
                chunkText,
                voiceVal,
                emotionSelect ? emotionSelect.value : "default",
                refProfile.cleanedBlob,
                refProfile.cleanedFilename,
                cachedUpload
              );
          }
        }

        if (chunks.length > 1) {
          generateBtnText.textContent = `Synthesizing Part 0 / ${chunks.length} (0%)...`;
        }
        const synthRes = await synthesizeChunks(chunks, chunkSynthFn, concurrency);
        wavBlob = synthRes.wavBlob;
        if (synthRes.totalCount > 1) {
          partialNote =
            synthRes.completedCount < synthRes.totalCount
              ? ` [Partial ${synthRes.completedCount}/${synthRes.totalCount} parts]`
              : ` [${synthRes.totalCount} parts]`;
        }
      } else {
        const formData = new FormData();
        formData.append("text", text);
        formData.append("voice", voiceVal);
        formData.append("speed", speedSlider.value);

        if (activeMode === "builtin") {
          formData.append("preset_ref", "None (use base voice directly)");
        } else if (activeMode === "preset") {
          formData.append("preset_ref", presetSelect.value);
        } else if (activeMode === "custom") {
          formData.append("preset_ref", "None (use base voice directly)");
          formData.append(
            "reference_audio",
            refProfile ? refProfile.cleanedBlob : customAudioBlob,
            refProfile ? refProfile.cleanedFilename : customAudioFilename || "reference.wav"
          );
        }

        const response = await fetch(`${baseUrl}/api/tts`, {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          let errDetail = `Server returned HTTP ${response.status}`;
          try {
            const errJson = await response.json();
            if (errJson.detail) errDetail = errJson.detail;
          } catch (_) {}
          throw new Error(errDetail);
        }

        wavBlob = await response.blob();
      }

      if (activeMode !== "builtin" && deepMatchToggle && deepMatchToggle.checked && refProfile) {
        generateBtnText.textContent = "Matching Reference Pitch & EQ...";
        wavBlob = await masterVoiceWithProfile(wavBlob, refProfile);
      }

      if (bgmToggle && bgmToggle.checked) {
        generateBtnText.textContent = "Mixing Cinematic Background Effect...";
        wavBlob = await mixCinematicAmbience(wavBlob, bgmVolume ? bgmVolume.value : 0.22);
      }

      const wavUrl = URL.createObjectURL(wavBlob);
      const filename = `openvoice_${Date.now()}.wav`;

      const bgmSuffix = bgmToggle && bgmToggle.checked ? " + BGM" : "";
      const modeLabel =
        (activeMode === "builtin"
          ? `${KOKORO_VOICE_MAP[voiceVal] ? "Storyteller" : "Built-in"} Voice${bgmSuffix}`
          : activeMode === "preset"
          ? `${presetSelect.value.split(" (")[0]}${bgmSuffix}`
          : `Cloned (${customAudioFilename || "custom"})${bgmSuffix}`) + partialNote;

      const item = {
        url: wavUrl,
        filename,
        label: modeLabel,
        voice: voiceVal,
        speed: speedSlider.value,
        text,
        timestamp: new Date().toLocaleTimeString(),
      };

      sessionHistory.unshift(item);
      activateOutput(item);
      renderHistory();
      setStatus(isHfFreeBackend(baseUrl) ? "Connected (HF Free Cloud 24/7)" : "Connected", "ok");
    } catch (err) {
      showError(`Generation failed: ${err.message}`);
    } finally {
      generateBtn.disabled = false;
      generateSpinner.classList.add("hidden");
      generateBtnText.textContent = "Generate Speech";
    }
  }

  // Event listeners
  textInput.addEventListener("input", updateTextStats);
  speedSlider.addEventListener("input", () => {
    speedValue.textContent = `${Number(speedSlider.value).toFixed(2)}x`;
  });

  if (bgmToggle) {
    bgmToggle.addEventListener("change", () => {
      userTouchedBgm = true;
      syncBgmUi();
    });
  }
  if (bgmVolume) {
    bgmVolume.addEventListener("input", syncBgmUi);
  }
  presetSelect.addEventListener("change", maybeAutoEnableCinematicBgm);

  document.querySelectorAll(".pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      textInput.value = btn.dataset.text;
      voiceSelect.value = btn.dataset.lang;
      updateTextStats();
    });
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => setActiveMode(btn.dataset.mode));
  });

  browseFileBtn.addEventListener("click", () => refFileInput.click());
  refFileInput.addEventListener("change", () => {
    const file = refFileInput.files && refFileInput.files[0];
    if (file) {
      setReferenceClip(file, file.name);
    }
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) {
      setReferenceClip(file, file.name);
    }
  });

  recordBtn.addEventListener("click", toggleRecording);
  clearRefBtn.addEventListener("click", clearReferenceClip);
  testConnBtn.addEventListener("click", testConnection);
  generateBtn.addEventListener("click", generateSpeech);
  if (stopGenBtn) {
    stopGenBtn.addEventListener("click", () => {
      cancelRequested = true;
      stopGenBtn.disabled = true;
      stopGenBtn.textContent = "Finishing current part...";
    });
  }

  useHfCloudBtn.addEventListener("click", () => {
    backendUrlInput.value = HF_FREE_MODE;
    testConnection();
  });
  useOriginBtn.addEventListener("click", () => {
    if (window.location.protocol.startsWith("http")) {
      backendUrlInput.value = normalizeBaseUrl(window.location.origin);
      testConnection();
    }
  });
  useLocalBtn.addEventListener("click", () => {
    backendUrlInput.value = "http://127.0.0.1:7860";
    testConnection();
  });

  clearHistoryBtn.addEventListener("click", () => {
    sessionHistory.forEach((item) => URL.revokeObjectURL(item.url));
    sessionHistory.length = 0;
    renderHistory();
  });

  openGuideBtn.addEventListener("click", () => guideModal.classList.remove("hidden"));
  closeGuideBtn.addEventListener("click", () => guideModal.classList.add("hidden"));
  modalBackdrop.addEventListener("click", () => guideModal.classList.add("hidden"));

  // Init
  backendUrlInput.value = detectInitialBackendUrl();
  updateTextStats();
  syncBgmUi();
  testConnection();
})();
