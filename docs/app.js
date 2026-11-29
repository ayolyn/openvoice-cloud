(() => {
  const STORAGE_KEY = "openvoice_api_url";
  const HF_MELO_BASE = "https://mrfakename-melotts.hf.space";
  const HF_CLONE_BASE = "https://kevinwang676-openvoice-v2.hf.space";
  const HF_FREE_MODE = "hf-free";

  const PRESET_FILE_MAP = {
    "Sample Voice 1 (example_reference.mp3)": "resources/example_reference.mp3",
    "Sample Voice 2 (demo_speaker0.mp3)": "resources/demo_speaker0.mp3",
    "Sample Voice 3 (demo_speaker1.mp3)": "resources/demo_speaker1.mp3",
    "Sample Voice 4 (demo_speaker2.mp3)": "resources/demo_speaker2.mp3",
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

  let activeMode = "builtin";
  let customAudioBlob = null;
  let customAudioFilename = null;
  let customPreviewUrl = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordedChunks = [];
  let timerInterval = null;
  let recordSeconds = 0;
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

  function setActiveMode(mode) {
    activeMode = mode;
    tabBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.mode === mode));
    Object.entries(panels).forEach(([key, panel]) => {
      panel.classList.toggle("active", key === mode);
    });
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
          "Connected to Free 24/7 Hugging Face Cloud (MeloTTS + OpenVoice V2 Voice Cloner) — all 11 built-in voices AND zero-shot Voice Cloning are ready!";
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
      backendMeta.textContent = `Could not reach ${baseUrl}/api/health (${err.message}). If using a Hugging Face Space, wait for it to wake up or build.`;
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
    const sseText = await sseRes.text();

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
      throw new Error(`HF Cloud generation error: ${errorData}`);
    }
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

  async function generateCloneViaHfFreeCloud(text, voiceLabel, emotionStyle, refBlob, refFilename) {
    const uploadFd = new FormData();
    uploadFd.append("files", refBlob, refFilename || "reference.mp3");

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

    const fileObj = { name: serverPath, data: null, is_file: true };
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
      activeMode === "builtin" ? "Generating Speech..." : "Cloning Voice (takes ~5–20s)...";

    try {
      let wavBlob;
      if (isHfFreeBackend(baseUrl)) {
        if (activeMode === "builtin") {
          wavBlob = await generateViaHfFreeCloud(text, voiceSelect.value, speedSlider.value);
        } else if (activeMode === "preset") {
          const presetPath = PRESET_FILE_MAP[presetSelect.value];
          if (!presetPath) {
            throw new Error("Selected preset sample audio was not found.");
          }
          const presetRes = await fetch(presetPath);
          if (!presetRes.ok) {
            throw new Error(`Could not load preset clip ${presetPath} (HTTP ${presetRes.status})`);
          }
          const presetBlob = await presetRes.blob();
          wavBlob = await generateCloneViaHfFreeCloud(
            text,
            voiceSelect.value,
            emotionSelect ? emotionSelect.value : "default",
            presetBlob,
            presetPath.split("/").pop()
          );
        } else {
          wavBlob = await generateCloneViaHfFreeCloud(
            text,
            voiceSelect.value,
            emotionSelect ? emotionSelect.value : "default",
            customAudioBlob,
            customAudioFilename || "reference.mp3"
          );
        }
      } else {
        const formData = new FormData();
        formData.append("text", text);
        formData.append("voice", voiceSelect.value);
        formData.append("speed", speedSlider.value);

        if (activeMode === "builtin") {
          formData.append("preset_ref", "None (use base voice directly)");
        } else if (activeMode === "preset") {
          formData.append("preset_ref", presetSelect.value);
        } else if (activeMode === "custom") {
          formData.append("preset_ref", "None (use base voice directly)");
          formData.append("reference_audio", customAudioBlob, customAudioFilename || "reference.wav");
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

      const wavUrl = URL.createObjectURL(wavBlob);
      const filename = `openvoice_${Date.now()}.wav`;

      const modeLabel =
        activeMode === "builtin"
          ? isHfFreeBackend(baseUrl)
            ? "Built-in Voice (HF Cloud)"
            : "Built-in Voice"
          : activeMode === "preset"
          ? presetSelect.value.split(" (")[0]
          : `Cloned (${customAudioFilename || "custom"})`;

      const item = {
        url: wavUrl,
        filename,
        label: modeLabel,
        voice: voiceSelect.value,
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
  testConnection();
})();
