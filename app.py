import os
import shutil
import threading
import time
import uuid
import webbrowser
from pathlib import Path
from typing import Optional

# Set generous Hugging Face timeouts BEFORE importing huggingface_hub / transformers / melo
os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", "300")
os.environ.setdefault("HF_HUB_ETAG_TIMEOUT", "60")

import huggingface_hub
import huggingface_hub.constants

huggingface_hub.constants.HF_HUB_DOWNLOAD_TIMEOUT = int(os.environ["HF_HUB_DOWNLOAD_TIMEOUT"])
huggingface_hub.constants.HF_HUB_ETAG_TIMEOUT = int(os.environ["HF_HUB_ETAG_TIMEOUT"])

import imageio_ffmpeg


def _configure_ffmpeg() -> str:
    """Ensure ffmpeg is discoverable on PATH and configured for pydub."""
    existing = shutil.which("ffmpeg")
    if existing:
        return existing

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    shim_name = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    shim_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".ffmpeg_bin")
    os.makedirs(shim_dir, exist_ok=True)
    shim_path = os.path.join(shim_dir, shim_name)
    if not os.path.exists(shim_path):
        shutil.copy2(ffmpeg_exe, shim_path)
    os.environ["PATH"] = shim_dir + os.pathsep + ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
    return shim_path


_FFMPEG_CMD = _configure_ffmpeg()

from pydub import AudioSegment

AudioSegment.converter = _FFMPEG_CMD

import gradio as gr
import torch
import transformers
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Prefer local Hugging Face cache first so startup is instant and works offline once cached
_orig_tok_from_pretrained = transformers.AutoTokenizer.from_pretrained
_orig_mdl_from_pretrained = transformers.AutoModelForMaskedLM.from_pretrained


def _cached_tok_from_pretrained(*args, **kwargs):
    try:
        return _orig_tok_from_pretrained(*args, local_files_only=True, **kwargs)
    except Exception:
        return _orig_tok_from_pretrained(*args, **kwargs)


def _cached_mdl_from_pretrained(*args, **kwargs):
    try:
        return _orig_mdl_from_pretrained(*args, local_files_only=True, **kwargs)
    except Exception:
        return _orig_mdl_from_pretrained(*args, **kwargs)


transformers.AutoTokenizer.from_pretrained = _cached_tok_from_pretrained
transformers.AutoModelForMaskedLM.from_pretrained = _cached_mdl_from_pretrained

from melo.api import TTS
from openvoice import se_extractor
from openvoice.api import ToneColorConverter

BASE_DIR = Path(__file__).resolve().parent
CKPT_CONVERTER = BASE_DIR / "checkpoints_v2" / "converter"
SES_DIR = BASE_DIR / "checkpoints_v2" / "base_speakers" / "ses"
OUTPUT_DIR = BASE_DIR / "outputs_v2"
UPLOADS_DIR = OUTPUT_DIR / "uploads"
PROCESSED_DIR = BASE_DIR / "processed"
RESOURCES_DIR = BASE_DIR / "resources"
DOCS_DIR = BASE_DIR / "docs"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"

VOICE_OPTIONS = {
    "English (US)": ("EN", "EN-US", "en-us"),
    "English (British)": ("EN", "EN-BR", "en-br"),
    "English (Australian)": ("EN", "EN-AU", "en-au"),
    "English (Indian)": ("EN", "EN_INDIA", "en-india"),
    "English (Default)": ("EN", "EN-Default", "en-default"),
    "English (Newest)": ("EN_NEWEST", "EN-Newest", "en-newest"),
    "Spanish": ("ES", "ES", "es"),
    "French": ("FR", "FR", "fr"),
    "Chinese": ("ZH", "ZH", "zh"),
    "Japanese": ("JP", "JP", "jp"),
    "Korean": ("KR", "KR", "kr"),
}

PRESET_REFERENCES = {
    "None (use base voice directly)": None,
    "🎬 Cinematic Storyteller (Deep Narrator)": str(RESOURCES_DIR / "cinematic_storyteller.mp3"),
    "Sample Voice 1 (example_reference.mp3)": str(RESOURCES_DIR / "example_reference.mp3"),
    "Sample Voice 2 (demo_speaker0.mp3)": str(RESOURCES_DIR / "demo_speaker0.mp3"),
    "Sample Voice 3 (demo_speaker1.mp3)": str(RESOURCES_DIR / "demo_speaker1.mp3"),
    "Sample Voice 4 (demo_speaker2.mp3)": str(RESOURCES_DIR / "demo_speaker2.mp3"),
}

print(f"[OpenVoice V2] Loading ToneColorConverter on {DEVICE}...")
tone_color_converter = ToneColorConverter(str(CKPT_CONVERTER / "config.json"), device=DEVICE)
tone_color_converter.load_ckpt(str(CKPT_CONVERTER / "checkpoint.pth"))
print("[OpenVoice V2] ToneColorConverter ready!")

_tts_cache = {}
_se_cache = {}
_inference_lock = threading.Lock()


def get_tts_model(language: str) -> TTS:
    if language not in _tts_cache:
        print(f"[MeloTTS] Loading language model: {language} (first time may download weights)...")
        _tts_cache[language] = TTS(language=language, device=DEVICE)
    return _tts_cache[language]


def _prepare_reference_wav(audio_path: str) -> tuple[str, bool]:
    """Convert browser/non-standard audio formats (e.g. webm, m4a, ogg) to wav for librosa/VAD."""
    p = Path(audio_path)
    if p.suffix.lower() in {".wav", ".mp3"}:
        return str(p), False
    converted_path = UPLOADS_DIR / f"norm_{uuid.uuid4().hex[:10]}.wav"
    audio = AudioSegment.from_file(str(p))
    audio.export(str(converted_path), format="wav")
    return str(converted_path), True


def get_target_se(audio_path: str):
    p = Path(audio_path)
    cache_key = (str(p.resolve()), p.stat().st_mtime)
    if cache_key not in _se_cache:
        print(f"[OpenVoice V2] Extracting voice embedding from: {p.name}")
        prepared_path, cleanup_converted = _prepare_reference_wav(str(p))
        try:
            target_se, _ = se_extractor.get_se(
                prepared_path,
                tone_color_converter,
                target_dir=str(PROCESSED_DIR),
                vad=True,
            )
        finally:
            if cleanup_converted:
                try:
                    Path(prepared_path).unlink(missing_ok=True)
                except OSError:
                    pass
        _se_cache[cache_key] = target_se
    return _se_cache[cache_key]


def _resolve_speaker_id(model: TTS, speaker_name: str) -> int:
    speaker_ids = model.hps.data.spk2id
    speaker_id = speaker_ids.get(speaker_name)
    if speaker_id is not None:
        return speaker_id

    norm_target = speaker_name.lower().replace("_", "-")
    for key, val in speaker_ids.items():
        if key.lower().replace("_", "-") == norm_target:
            return val
    return next(iter(speaker_ids.values()))


def generate_speech(
    text: str,
    voice_label: str,
    speed: float = 1.0,
    preset_ref: str = "None (use base voice directly)",
    custom_ref: Optional[str] = None,
) -> tuple[str, str]:
    if not text or not text.strip():
        raise ValueError("Please enter some text to generate speech.")
    if voice_label not in VOICE_OPTIONS:
        if voice_label.startswith("🎬 Storyteller"):
            voice_label = "English (British)" if "British" in voice_label else "English (US)"
        else:
            raise ValueError(f"Unsupported voice '{voice_label}'. Choose one of: {', '.join(VOICE_OPTIONS.keys())}")

    speed_clamped = max(0.5, min(1.8, float(speed)))
    language, speaker_name, se_key = VOICE_OPTIONS[voice_label]

    ref_path = None
    if custom_ref is not None and str(custom_ref).strip():
        ref_path = str(custom_ref)
    elif preset_ref and PRESET_REFERENCES.get(preset_ref):
        ref_path = PRESET_REFERENCES[preset_ref]

    if ref_path and not Path(ref_path).is_file():
        raise FileNotFoundError(f"Reference audio not found: {ref_path}")

    with _inference_lock:
        model = get_tts_model(language)
        speaker_id = _resolve_speaker_id(model, speaker_name)

        unique_id = f"{time.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        base_wav = OUTPUT_DIR / f"base_{se_key}_{unique_id}.wav"
        model.tts_to_file(text.strip(), speaker_id, str(base_wav), speed=speed_clamped)

        if not ref_path:
            return str(base_wav), f"Generated with built-in voice: {voice_label} -> {base_wav.name}"

        source_se_path = SES_DIR / f"{se_key}.pth"
        source_se = torch.load(str(source_se_path), map_location=DEVICE)
        target_se = get_target_se(ref_path)

        out_wav = OUTPUT_DIR / f"cloned_{se_key}_{unique_id}.wav"
        tone_color_converter.convert(
            audio_src_path=str(base_wav),
            src_se=source_se,
            tgt_se=target_se,
            output_path=str(out_wav),
            message="@MyShell",
        )

        try:
            base_wav.unlink(missing_ok=True)
        except OSError:
            pass

        return str(out_wav), f"Cloned voice ({Path(ref_path).name}) speaking {voice_label} -> {out_wav.name}"


def _gradio_generate(text: str, voice_label: str, speed: float, preset_ref: str, custom_ref):
    try:
        return generate_speech(text, voice_label, speed, preset_ref, custom_ref)
    except Exception as exc:
        raise gr.Error(str(exc)) from exc


with gr.Blocks(title="OpenVoice V2 - Unlimited Local & Cloud Voice Generator") as demo:
    gr.Markdown(
        """
        # OpenVoice V2 — Unlimited Voice Generation & Cloning
        Generate unlimited speech with multiple languages & accents, or clone **any** voice from a short audio clip (2–30 seconds).

        **Tip:** Open [/studio/](/studio/) for the enhanced Studio Web UI with microphone recording and session history.
        """
    )

    with gr.Row():
        with gr.Column(scale=2):
            text_input = gr.Textbox(
                label="Text to Speak",
                placeholder="Type or paste any text here...",
                lines=5,
                value="Hello! OpenVoice V2 is running for unlimited voice generation and cloning.",
            )
            with gr.Row():
                voice_dropdown = gr.Dropdown(
                    choices=list(VOICE_OPTIONS.keys()),
                    value="English (US)",
                    label="Base Language & Accent",
                )
                speed_slider = gr.Slider(
                    minimum=0.5,
                    maximum=1.8,
                    value=1.0,
                    step=0.05,
                    label="Speaking Speed",
                )

            gr.Markdown("### Voice Cloning (Optional)")
            preset_dropdown = gr.Dropdown(
                choices=list(PRESET_REFERENCES.keys()),
                value="None (use base voice directly)",
                label="Built-in Reference Voices",
            )
            custom_audio = gr.Audio(
                label="Or Upload / Record Your Own Reference Voice (2–30 sec clip, overrides preset)",
                type="filepath",
            )
            generate_btn = gr.Button("Generate Voice", variant="primary")

        with gr.Column(scale=1):
            audio_output = gr.Audio(label="Generated Speech", type="filepath")
            status_output = gr.Textbox(label="Status", interactive=False)
            gr.Markdown(f"Generated `.wav` files are saved to:\n`{OUTPUT_DIR}`")

    generate_btn.click(
        fn=_gradio_generate,
        inputs=[text_input, voice_dropdown, speed_slider, preset_dropdown, custom_audio],
        outputs=[audio_output, status_output],
    )


api_app = FastAPI(title="OpenVoice V2 Studio API", version="1.0.0")
api_app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@api_app.get("/api/health")
def health_check():
    presets = [k for k, v in PRESET_REFERENCES.items() if v is not None and Path(v).is_file()]
    return {
        "status": "ok",
        "device": DEVICE,
        "voices": list(VOICE_OPTIONS.keys()),
        "presets": presets,
    }


@api_app.get("/api/voices")
def list_voices():
    presets = [k for k, v in PRESET_REFERENCES.items() if v is not None and Path(v).is_file()]
    return {
        "voices": list(VOICE_OPTIONS.keys()),
        "presets": ["None (use base voice directly)"] + presets,
    }


@api_app.post("/api/tts")
def synthesize_speech(
    text: str = Form(...),
    voice: str = Form("English (US)"),
    speed: float = Form(1.0),
    preset_ref: str = Form("None (use base voice directly)"),
    reference_audio: Optional[UploadFile] = File(None),
):
    temp_upload_path: Optional[Path] = None
    try:
        if reference_audio is not None and reference_audio.filename:
            suffix = Path(reference_audio.filename).suffix or ".wav"
            temp_upload_path = UPLOADS_DIR / f"ref_{uuid.uuid4().hex[:10]}{suffix}"
            with temp_upload_path.open("wb") as buffer:
                shutil.copyfileobj(reference_audio.file, buffer)

        wav_path, status_msg = generate_speech(
            text=text,
            voice_label=voice,
            speed=speed,
            preset_ref=preset_ref,
            custom_ref=str(temp_upload_path) if temp_upload_path else None,
        )
        return FileResponse(
            path=wav_path,
            media_type="audio/wav",
            filename=Path(wav_path).name,
            headers={"X-OpenVoice-Status": status_msg},
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        if reference_audio is not None:
            try:
                reference_audio.file.close()
            except Exception:
                pass
        if temp_upload_path is not None:
            try:
                temp_upload_path.unlink(missing_ok=True)
            except OSError:
                pass


if DOCS_DIR.is_dir():
    api_app.mount("/studio", StaticFiles(directory=str(DOCS_DIR), html=True), name="studio")

app = gr.mount_gradio_app(api_app, demo, path="/")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 7860))
    if os.name == "nt" and not os.environ.get("SPACE_ID") and not os.environ.get("NO_BROWSER"):
        threading.Timer(1.5, lambda: webbrowser.open(f"http://127.0.0.1:{port}/studio/")).start()
    uvicorn.run(app, host="0.0.0.0", port=port)
