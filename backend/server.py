from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import torch
from diffusers import DiffusionPipeline, DPMSolverMultistepScheduler
from diffusers.utils import export_to_video
import os

app = Flask(__name__)
CORS(app)

pipe = None

def load_model():
    global pipe
    if pipe is None:
        print("Loading Video Model into memory...")
        # Automatically use Mac GPU (mps) if available
        device = "mps" if torch.backends.mps.is_available() else "cpu"
        
        # We use a standard Hugging Face text-to-video model
        pipe = DiffusionPipeline.from_pretrained(
            "damo-vilab/text-to-video-ms-1.7b", 
            torch_dtype=torch.float16 if device == "mps" else torch.float32, 
            variant="fp16" if device == "mps" else None
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
        # Enable offload to save Mac memory
        pipe.enable_model_cpu_offload()
        print("Model Loaded Successfully!")

@app.route('/generate_video', methods=['POST'])
def generate_video():
    data = request.json
    prompt = data.get('prompt', '')
    
    if not prompt:
        return jsonify({"error": "Prompt is required"}), 400
        
    try:
        load_model()
        print(f"Generating video for prompt: {prompt}")
        
        # Generate the core true AI clip (usually 16 frames, ~2 seconds)
        # Using 25 steps for high quality output
        video_frames = pipe(prompt, num_inference_steps=25).frames
        
        # video_frames[0] is typically a list of PIL Images or numpy arrays
        frames = video_frames[0]
        
        # Ensure frames are numpy arrays (moviepy expects RGB uint8 arrays)
        import numpy as np
        if not isinstance(frames[0], np.ndarray):
            frames = [np.array(f) for f in frames]
        elif frames[0].dtype != np.uint8:
            frames = [(f * 255).astype(np.uint8) for f in frames]
            
        try:
            try:
                from moviepy import ImageSequenceClip, concatenate_videoclips
            except ImportError:
                from moviepy.editor import ImageSequenceClip, concatenate_videoclips
            
            # Create the 2-second base clip directly from memory frames
            clip = ImageSequenceClip(frames, fps=8)
            
            # 2 minutes = 120 seconds.
            loops = int(120 / clip.duration)
            if loops < 1: loops = 1
            
            # Concatenate to create a seamless 2-minute video!
            final_clip = concatenate_videoclips([clip] * loops)
            final_path = os.path.join(os.getcwd(), "final_2min_video.mp4")
            
            # Write the file
            final_clip.write_videofile(final_path, codec="libx264", audio=False)
            
            return send_file(final_path, mimetype='video/mp4')
            
        except Exception as moviepy_err:
            raise Exception(f"Video Compilation Failed: {str(moviepy_err)}")

    except Exception as e:
        print(e)
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("Starting Local AI Video Server on port 5000...")
    app.run(port=5000)
