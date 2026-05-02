import React, { useState, useEffect } from 'react';
import { Video, Image as ImageIcon, Sparkles, Download, Play, Tv, Loader2, Monitor, Key } from 'lucide-react';
import { HfInference } from '@huggingface/inference';

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [mediaType, setMediaType] = useState('image'); // default to image
  const [quality, setQuality] = useState('high'); 
  const [hfToken, setHfToken] = useState(() => localStorage.getItem('hf_token') || '');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [result, setResult] = useState(null); // { type, url, mimeType }

  // Save token to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('hf_token', hfToken);
  }, [hfToken]);

  const generateAIImage = async (textPrompt) => {
    if (!hfToken) throw new Error("Hugging Face token is missing!");
    
    // Use the official Hugging Face SDK. It automatically handles the correct endpoints,
    // CORS headers, routing, and avoids all 404 errors completely!
    const hf = new HfInference(hfToken);
    
    const blob = await hf.textToImage({
      model: 'stabilityai/stable-diffusion-xl-base-1.0',
      inputs: textPrompt,
      parameters: {
        negative_prompt: "blurry, bad quality, watermark, distorted",
      }
    });

    return URL.createObjectURL(blob);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!hfToken.trim()) {
      alert("Please enter your Hugging Face Token first!");
      return;
    }
    
    setIsGenerating(true);
    setResult(null);
    setProgress(0);
    
    try {
      if (mediaType === 'image') {
        setStatusText("Requesting Image from Hugging Face AI...");
        setProgress(30);
        
        const imageUrl = await generateAIImage(prompt);
        
        setProgress(100);
        setResult({ type: 'image', url: imageUrl });
        setIsGenerating(false);
        
      } else {
        // --- LOCAL PYTHON VIDEO ENGINE ---
        setStatusText("Waking up Local Python Video Engine...");
        setProgress(10);
        
        try {
          setStatusText("Rendering Real AI Video (This may take several minutes)...");
          setProgress(30);
          
          // Poll local Python server (using 127.0.0.1 avoids Mac IPv6 localhost routing bugs)
          const response = await fetch('http://127.0.0.1:5000/generate_video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt })
          });
          
          if (!response.ok) {
            const errData = await response.json().catch(() => null);
            throw new Error(`Python Server Error: ${errData?.error || response.statusText}`);
          }
          
          setStatusText("Processing 2-Minute Extended Output...");
          setProgress(80);
          
          const blob = await response.blob();
          const blobUrl = URL.createObjectURL(blob);
          
          setProgress(100);
          setResult({ type: 'video', url: blobUrl, mimeType: 'video/mp4' });
          setIsGenerating(false);
          
        } catch (e) {
          if (e.message.includes('Python Server Error')) throw e;
          throw new Error(`Failed to connect. Make sure 'python backend/server.py' is running. (Details: ${e.message})`);
        }
      }
    } catch (e) {
      console.error(e);
      setStatusText(`Error: ${e.message}`);
      // Leave error on screen longer
      setTimeout(() => setIsGenerating(false), 8000);
    }
  };

  const downloadMedia = async () => {
    if (!result) return;
    try {
      const link = document.createElement('a');
      link.href = result.url;
      
      let extension = 'webm';
      if (result.type === 'video') {
        if (result.mimeType && result.mimeType.includes('mp4')) extension = 'mp4';
      } else {
        extension = 'jpg';
      }
      
      link.download = `NexaVision_Generation.${extension}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error(e);
      window.open(result.url, '_blank');
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>NexaVision Studio</h1>
        <p>Powered by Hugging Face AI</p>
      </header>

      <main className="main-content">
        {/* Left Panel: Controls */}
        <div className="glass-panel">
          
          {/* API Key Input */}
          <div className="form-group" style={{ background: 'rgba(139, 92, 246, 0.1)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(139, 92, 246, 0.3)' }}>
            <label style={{ color: '#c4b5fd' }}><Key size={16} /> Hugging Face Token</label>
            <input 
              type="password" 
              className="input" 
              placeholder="hf_..."
              value={hfToken}
              onChange={(e) => setHfToken(e.target.value)}
              style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.4)', fontSize: '0.9rem' }}
              disabled={isGenerating}
            />
            <span style={{ fontSize: '0.8rem', color: '#a78bfa', marginTop: '0.25rem' }}>Your token is stored locally in your browser.</span>
          </div>

          <div className="form-group" style={{ flexGrow: 1 }}>
            <label><Sparkles size={18} color="var(--primary)" /> Prompt / Story</label>
            <textarea 
              className="textarea" 
              placeholder="Describe your scene in detail. E.g., A cyberpunk city in the rain, ultra detailed, cinematic lighting..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              style={{ flexGrow: 1, minHeight: '120px' }}
              disabled={isGenerating}
            />
          </div>

          <div className="form-group">
            <label>Format</label>
            <div className="toggle-group">
              <button 
                className={`toggle-btn ${mediaType === 'image' ? 'active' : ''}`}
                onClick={() => setMediaType('image')}
                disabled={isGenerating}
              >
                <ImageIcon size={18} /> High-Res Image
              </button>
              <button 
                className={`toggle-btn ${mediaType === 'video' ? 'active' : ''}`}
                onClick={() => setMediaType('video')}
                disabled={isGenerating}
              >
                <Video size={18} /> Cinematic Video
              </button>
            </div>
          </div>

          <button 
            className="generate-btn" 
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim() || !hfToken.trim()}
          >
            {isGenerating ? (
              <>
                <Loader2 className="animate-spin" /> Rendering...
              </>
            ) : (
              <>
                <Sparkles /> Generate via Hugging Face
              </>
            )}
          </button>
        </div>

        {/* Right Panel: Result Preview */}
        <div className="glass-panel result-panel">
          {!isGenerating && !result && (
            <div className="empty-state">
              <ImageIcon size={64} opacity={0.3} />
              <p style={{ maxWidth: '300px', lineHeight: '1.5' }}>
                Enter your Hugging Face token and a prompt to generate stunning true AI creations.
              </p>
            </div>
          )}

          {isGenerating && (
            <div className="loading-state">
              <div className="progress-container">
                <div className="progress-bar" style={{ width: `${Math.max(5, progress)}%` }}></div>
              </div>
              <p className="status-text">{statusText}</p>
            </div>
          )}

          {!isGenerating && result && (
            <div className="media-container">
              {result.type === 'video' ? (
                <video 
                  src={result.url} 
                  controls 
                  autoPlay 
                  loop 
                  className="media-preview"
                />
              ) : (
                <img 
                  src={result.url} 
                  alt="Generated AI Masterpiece" 
                  className="media-preview"
                />
              )}
              
              <button className="download-btn" onClick={downloadMedia}>
                <Download size={20} /> Download {result.type === 'video' ? 'Video' : 'Image'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
