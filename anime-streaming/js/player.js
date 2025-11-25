let currentHLS = null;
let currentQualityLevels = [];

async function playHLS(hlsURL, options = {}) {
    console.log('📺 Playing HLS stream:', hlsURL);
    
    const videoElement = document.getElementById('videoElement');
    const videoContainer = document.getElementById('videoContainer');
    
    try {
        stopPlayback();
        
        if (!videoElement || videoElement.tagName !== 'VIDEO') {
            videoContainer.innerHTML = `
                <video id="videoElement" controls></video>
                <div id="videoOverlay" class="video-overlay">
                    <i class="fas fa-circle-notch fa-spin"></i>
                    <p id="overlayMessage">Загрузка...</p>
                    <div id="torrentStats"></div>
                </div>
            `;
        }
        
        const video = document.getElementById('videoElement');
        
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
            console.log('✓ Using native HLS support');
            video.src = hlsURL;
            video.play();
            hideVideoOverlay();
        } 
        else if (window.Hls && Hls.isSupported()) {
            console.log('✓ Using HLS.js');
            
            const hls = new Hls({
                debug: false,
                enableWorker: true,
                lowLatencyMode: true,
                backBufferLength: 90,
                maxBufferLength: 30,
                maxMaxBufferLength: 600,
                autoStartLoad: true,
                startLevel: -1,
                capLevelToPlayerSize: true,
                ...options
            });
            
            hls.loadSource(hlsURL);
            hls.attachMedia(video);
            
            hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                console.log('✓ HLS manifest parsed');
                console.log(`📊 Available qualities:`, data.levels.map(l => `${l.height}p`));
                
                currentQualityLevels = data.levels;
                
                updateQualitySelector(hls, data.levels);
                
                video.play().catch(e => {
                    console.log('Autoplay prevented:', e);
                    hideVideoOverlay();
                });
                
                hideVideoOverlay();
            });
            
            hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
                const level = hls.levels[data.level];
                console.log(`🎬 Quality switched to: ${level.height}p`);
                updateQualityDisplay(level);
            });
            
            hls.on(Hls.Events.ERROR, (event, data) => {
                console.error('HLS error:', data);
                
                if (data.fatal) {
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.log('⚠️ Network error, trying to recover...');
                            hls.startLoad();
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.log('⚠️ Media error, trying to recover...');
                            hls.recoverMediaError();
                            break;
                        default:
                            console.error('❌ Fatal error, cannot recover');
                            showVideoOverlay('Ошибка воспроизведения', data.details);
                            hls.destroy();
                            break;
                    }
                }
            });
            
            hls.on(Hls.Events.FRAG_BUFFERED, () => {
                const buffered = video.buffered;
                if (buffered.length > 0) {
                    const bufferedEnd = buffered.end(buffered.length - 1);
                    const duration = video.duration;
                    const percent = (bufferedEnd / duration) * 100;
                    console.log(`📊 Buffer: ${percent.toFixed(1)}%`);
                }
            });
            
            currentHLS = hls;
        } else {
            throw new Error('HLS не поддерживается браузером. Используйте современный браузер.');
        }
        
    } catch (error) {
        console.error('HLS playback error:', error);
        showVideoOverlay('Ошибка воспроизведения', error.message);
    }
}

function updateQualitySelector(hls, levels) {
    let qualityContainer = document.getElementById('qualitySelector');
    
    if (!qualityContainer) {
        qualityContainer = document.createElement('div');
        qualityContainer.id = 'qualitySelector';
        qualityContainer.className = 'quality-selector';
        
        const videoContainer = document.getElementById('videoContainer');
        videoContainer.appendChild(qualityContainer);
    }
    
    qualityContainer.innerHTML = '<span style="opacity: 0.6; font-size: 12px; margin-right: 10px;">Quality:</span>';
    
    const autoBtn = document.createElement('button');
    autoBtn.textContent = 'Auto';
    autoBtn.className = 'quality-btn active';
    autoBtn.onclick = () => {
        hls.currentLevel = -1;
        document.querySelectorAll('.quality-btn').forEach(b => b.classList.remove('active'));
        autoBtn.classList.add('active');
    };
    qualityContainer.appendChild(autoBtn);
    
    levels.forEach((level, index) => {
        const btn = document.createElement('button');
        btn.textContent = `${level.height}p`;
        btn.className = 'quality-btn';
        btn.onclick = () => {
            hls.currentLevel = index;
            document.querySelectorAll('.quality-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        };
        qualityContainer.appendChild(btn);
    });
}

function updateQualityDisplay(level) {
    const indicator = document.getElementById('currentQuality');
    if (indicator) {
        indicator.textContent = `${level.height}p`;
    }
}

async function playIframe(iframeURL) {
    console.log('🎬 Playing via iframe:', iframeURL);
    
    const videoContainer = document.getElementById('videoContainer');
    
    try {
        videoContainer.innerHTML = '';
        
        const iframe = document.createElement('iframe');
        iframe.src = iframeURL;
        iframe.width = '100%';
        iframe.height = '100%';
        iframe.frameBorder = '0';
        iframe.allowFullscreen = true;
        iframe.allow = 'autoplay; fullscreen';
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = 'none';
        
        videoContainer.appendChild(iframe);
        
        console.log('✓ Iframe player ready');
        
    } catch (error) {
        console.error('Iframe playback error:', error);
        showVideoOverlay('Ошибка воспроизведения', error.message);
    }
}

function stopPlayback() {
    console.log('⏹️ Stopping playback...');
    
    if (window.currentHLS) {
        window.currentHLS.destroy();
        window.currentHLS = null;
    }
    
    const videoElement = document.getElementById('videoElement');
    if (videoElement) {
        videoElement.pause();
        videoElement.src = '';
    }
    
    const videoContainer = document.getElementById('videoContainer');
    if (videoContainer) {
        videoContainer.innerHTML = `
            <video id="videoElement" controls></video>
            <div id="videoOverlay" class="video-overlay">
                <i class="fas fa-circle-notch fa-spin"></i>
                <p id="overlayMessage">Загрузка...</p>
                <div id="torrentStats"></div>
            </div>
        `;
    }
}

console.log('✓ Player script loaded (HLS + iframe support)');
