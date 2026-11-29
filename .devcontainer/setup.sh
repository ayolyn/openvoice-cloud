#!/usr/bin/env bash
set -euo pipefail

export HF_HUB_DOWNLOAD_TIMEOUT=300
export HF_HUB_ETAG_TIMEOUT=60

sudo apt-get update
sudo apt-get install -y --no-install-recommends ffmpeg git-lfs libsndfile1
git lfs install

python -m pip install --no-cache-dir --upgrade pip "setuptools<81" wheel
python -m pip install --no-cache-dir torch torchaudio --index-url https://download.pytorch.org/whl/cpu

if [ ! -d "$HOME/OpenVoice" ]; then
  git clone https://github.com/myshell-ai/OpenVoice.git "$HOME/OpenVoice"
fi
sed -i "s/num_splits = int(np.round(audio_dur \/ split_seconds))/num_splits = max(1, int(np.round(audio_dur \/ split_seconds))) if audio_dur >= 1.5 else 0/g" "$HOME/OpenVoice/openvoice/se_extractor.py"
python -m pip install --no-cache-dir --no-deps -e "$HOME/OpenVoice"

python -m pip install --no-cache-dir -r requirements.txt
python -m pip install --no-cache-dir --upgrade boto3 botocore

python -m unidic download
python -c "import nltk; nltk.download('averaged_perceptron_tagger_eng'); nltk.download('averaged_perceptron_tagger'); nltk.download('cmudict')"

if [ ! -d "checkpoints_v2" ]; then
  git clone https://huggingface.co/myshell-ai/OpenVoiceV2 checkpoints_v2
fi

# Pre-cache English MeloTTS weights so first synthesis is fast
python -c "from melo.api import TTS; TTS(language='EN', device='cpu')"

echo "OpenVoice V2 Codespaces setup complete!"
