FROM python:3.9-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    HF_HUB_DOWNLOAD_TIMEOUT=300 \
    HF_HUB_ETAG_TIMEOUT=60 \
    HOME=/home/user \
    PATH="/home/user/.local/bin:$PATH"

RUN apt-get update && apt-get install -y --no-install-recommends \
    git git-lfs ffmpeg libsndfile1 build-essential curl ca-certificates \
    && git lfs install \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user
USER user
WORKDIR /home/user/app

RUN pip install --no-cache-dir --upgrade pip "setuptools<81" wheel && \
    pip install --no-cache-dir torch torchaudio --index-url https://download.pytorch.org/whl/cpu

RUN git clone https://github.com/myshell-ai/OpenVoice.git /home/user/app/OpenVoice && \
    sed -i "s/num_splits = int(np.round(audio_dur \/ split_seconds))/num_splits = max(1, int(np.round(audio_dur \/ split_seconds))) if audio_dur >= 1.5 else 0/g" /home/user/app/OpenVoice/openvoice/se_extractor.py && \
    pip install --no-cache-dir --no-deps -e /home/user/app/OpenVoice

COPY --chown=user requirements.txt /home/user/app/requirements.txt
RUN pip install --no-cache-dir -r /home/user/app/requirements.txt && \
    pip install --no-cache-dir --upgrade boto3 botocore

RUN python -m unidic download && \
    python -c "import nltk; nltk.download('averaged_perceptron_tagger_eng'); nltk.download('averaged_perceptron_tagger'); nltk.download('cmudict')"

RUN git clone https://huggingface.co/myshell-ai/OpenVoiceV2 /home/user/app/checkpoints_v2 && \
    cp -r /home/user/app/OpenVoice/resources /home/user/app/resources

# Pre-cache MeloTTS English + BERT models during Docker build so first request is instant
RUN python -c "from melo.api import TTS; TTS(language='EN', device='cpu')"

COPY --chown=user app.py /home/user/app/app.py
COPY --chown=user docs /home/user/app/docs

EXPOSE 7860
CMD ["python", "app.py"]
