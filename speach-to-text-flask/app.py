from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import vosk
import wave
import os
import tempfile
import subprocess

app = Flask(__name__)
CORS(app)  # Enable CORS for React Native requests

# Initialize Vosk model (adjust path to your model)
MODEL_PATH = "./vosk-model-small-en-us-0.15"  # Your model folder
if not os.path.exists(MODEL_PATH):
    raise Exception(f"Vosk model not found at {MODEL_PATH}")

model = vosk.Model(MODEL_PATH)

def convert_to_wav(input_file_path, output_file_path):
    """Convert audio file to WAV format using ffmpeg"""
    try:
        subprocess.run([
            'ffmpeg', '-i', input_file_path, 
            '-acodec', 'pcm_s16le', 
            '-ac', '1', 
            '-ar', '16000', 
            output_file_path, '-y'
        ], check=True, capture_output=True)
        return True
    except subprocess.CalledProcessError:
        return False

def transcribe_audio(file_path):
    """Transcribe audio file using Vosk"""
    try:
        # Open WAV file
        wf = wave.open(file_path, 'rb')
        
        # Check if it's the correct format
        if wf.getnchannels() != 1 or wf.getsampwidth() != 2 or wf.getcomptype() != 'NONE':
            wf.close()
            return {"error": "Audio file must be WAV format mono PCM"}
        
        # Create recognizer
        rec = vosk.KaldiRecognizer(model, wf.getframerate())
        rec.SetWords(True)
        
        results = []
        final_result = ""
        
        # Process audio
        while True:
            data = wf.readframes(4000)
            if len(data) == 0:
                break
            if rec.AcceptWaveform(data):
                result = json.loads(rec.Result())
                if result.get('text'):
                    results.append(result)
                    final_result += result['text'] + " "
        
        # Get final result
        final = json.loads(rec.FinalResult())
        if final.get('text'):
            final_result += final['text']
        
        wf.close()
        
        return {
            "transcription": final_result.strip(),
            "results": results,
            "success": True
        }
        
    except Exception as e:
        return {"error": str(e), "success": False}

@app.route('/', methods=['GET'])
def health_check():
    return jsonify({"status": "Vosk Speech Recognition Server is running"})

@app.route('/transcribe', methods=['POST'])
def transcribe():
    try:
        # Check if audio file is present
        if 'audio' not in request.files:
            return jsonify({"error": "No audio file provided"}), 400
        
        audio_file = request.files['audio']
        if audio_file.filename == '':
            return jsonify({"error": "No audio file selected"}), 400
        
        # Create temporary files
        with tempfile.NamedTemporaryFile(suffix='.tmp', delete=False) as temp_input:
            audio_file.save(temp_input.name)
            temp_input_path = temp_input.name
        
        temp_wav_path = tempfile.mktemp(suffix='.wav')
        
        try:
            # Convert to WAV if needed
            if not audio_file.filename.lower().endswith('.wav'):
                if not convert_to_wav(temp_input_path, temp_wav_path):
                    return jsonify({"error": "Failed to convert audio to WAV format"}), 400
                transcription_result = transcribe_audio(temp_wav_path)
            else:
                transcription_result = transcribe_audio(temp_input_path)
            
            return jsonify(transcription_result)
            
        finally:
            # Clean up temporary files
            if os.path.exists(temp_input_path):
                os.unlink(temp_input_path)
            if os.path.exists(temp_wav_path):
                os.unlink(temp_wav_path)
                
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/transcribe-realtime', methods=['POST'])
def transcribe_realtime():
    """For real-time transcription chunks"""
    try:
        if 'audio' not in request.files:
            return jsonify({"error": "No audio data provided"}), 400
        
        audio_data = request.files['audio'].read()
        
        # Create recognizer for real-time processing
        rec = vosk.KaldiRecognizer(model, 16000)
        
        if rec.AcceptWaveform(audio_data):
            result = json.loads(rec.Result())
        else:
            result = json.loads(rec.PartialResult())
        
        return jsonify({
            "text": result.get('text', ''),
            "partial": result.get('partial', ''),
            "success": True
        })
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print(f"Loading Vosk model from: {MODEL_PATH}")
    print("Server starting...")
    app.run(host='0.0.0.0', port=5000, debug=True)