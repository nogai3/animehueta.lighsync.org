let currentAnime = null;
let allEpisodes = [];
let currentVideoSource = null;

const videoSourcesAPI = new VideoSourcesAPI();
const consumetAPI = new ConsumetAPI();

document.addEventListener('DOMContentLoaded', async () => {
    console.log('📺 Initializing Anime Page...');
    
    const params = new URLSearchParams(window.location.search);
    const animeId = params.get('id');
    
    if (!animeId) {
        showError('ID аниме не указан');
        return;
    }
    
    await loadAnimeInfo(animeId);
});

async function loadAnimeInfo(animeId) {
    try {
        console.log('📋 Loading anime:', animeId);
        
        currentAnime = await animeAPI.getAnimeById(animeId);
        
        console.log('✓ Anime loaded:', currentAnime);
        
        displayAnimeInfo();
        
        await loadEpisodes();
        
        await loadRecommendations();
        
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('animeContent').style.display = 'block';
        
    } catch (error) {
        console.error('Failed to load anime:', error);
        showError('Не удалось загрузить информацию об аниме');
    }
}

function displayAnimeInfo() {
    document.getElementById('pageTitle').textContent = `${currentAnime.title} - AnimeStream`;
    
    document.getElementById('animeTitle').textContent = currentAnime.title;
    
    const poster = document.getElementById('animePoster');
    if (currentAnime.images?.jpg?.large_image_url) {
        poster.innerHTML = `<img src="${currentAnime.images.jpg.large_image_url}" alt="${currentAnime.title}">`;
    }
    
    if (currentAnime.score) {
        document.getElementById('animeScore').textContent = currentAnime.score.toFixed(1);
    }
    
    document.getElementById('animeType').textContent = currentAnime.type || 'N/A';
    
    const year = currentAnime.year || currentAnime.aired?.prop?.from?.year;
    document.getElementById('animeYear').textContent = year || 'N/A';
    
    document.getElementById('animeEpisodes').textContent = currentAnime.episodes || '?';
    
    const status = currentAnime.status === 'Currently Airing' ? 'Выходит' :
                   currentAnime.status === 'Finished Airing' ? 'Завершено' :
                   currentAnime.status === 'Not yet aired' ? 'Анонсировано' :
                   currentAnime.status;
    document.getElementById('animeStatus').textContent = status;
    
    const genresContainer = document.getElementById('animeGenres');
    if (currentAnime.genres && currentAnime.genres.length > 0) {
        genresContainer.innerHTML = currentAnime.genres.map(genre => 
            `<span class="genre-tag">${genre.name}</span>`
        ).join('');
    }
    
    if (currentAnime.synopsis) {
        document.getElementById('animeSynopsis').textContent = currentAnime.synopsis;
    }
    
    if (currentAnime.trailer?.youtube_id) {
        const trailerSection = document.getElementById('trailerSection');
        const trailerContainer = document.getElementById('trailerContainer');
        
        trailerContainer.innerHTML = `
            <iframe 
                src="https://www.youtube.com/embed/${currentAnime.trailer.youtube_id}" 
                frameborder="0" 
                allowfullscreen
            ></iframe>
        `;
        
        trailerSection.style.display = 'block';
    }
}

async function loadEpisodes() {
    try {
        console.log('📼 Loading episodes via Consumet API...');
        
        const consumetData = await consumetAPI.searchByMALId(currentAnime.mal_id);
        
        if (consumetData && consumetData.episodes && consumetData.episodes.length > 0) {
            allEpisodes = consumetData.episodes.map((ep, index) => ({
                mal_id: ep.id,
                url: '',
                title: ep.title || `Episode ${ep.number}`,
                title_japanese: ep.title || '',
                title_romanji: ep.title || '',
                duration: ep.duration || 0,
                aired: ep.releaseDate || null,
                filler: false,
                recap: false,
                forum_url: '',
                episode_number: ep.number || (index + 1),
                consumet_id: ep.id,
                image: ep.image || currentAnime.images?.jpg?.image_url
            }));
            
            console.log(`✅ Loaded ${allEpisodes.length} episodes from Consumet`);
            displayEpisodesConsume();
            return;
        }
        
        console.log('⚠️ Consumet не вернул эпизоды, пробуем Jikan API...');
        allEpisodes = await animeAPI.getAnimeEpisodes(currentAnime.mal_id);
        
        if (allEpisodes && allEpisodes.length > 0) {
            console.log(`✅ Loaded ${allEpisodes.length} episodes from Jikan`);
            displayEpisodes();
        } else {
            throw new Error('No episodes found');
        }
        
    } catch (error) {
        console.error('Failed to load episodes:', error);
        document.getElementById('episodesGrid').innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px;">
                <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: var(--accent); margin-bottom: 20px;"></i>
                <p style="color: var(--text-secondary); margin-bottom: 15px;">
                    Эпизоды не найдены автоматически
                </p>
                <button class="action-btn primary" onclick="searchTorrents()">
                    <i class="fas fa-download"></i> Найти торренты вручную
                </button>
            </div>
        `;
    }
}

function displayEpisodesConsume() {
    const grid = document.getElementById('episodesGrid');
    grid.innerHTML = '';
    
    allEpisodes.forEach((episode, index) => {
        const card = document.createElement('div');
        card.className = 'episode-card';
        card.innerHTML = `
            <div class="episode-thumbnail">
                ${episode.image ? 
                    `<img src="${episode.image}" alt="Episode ${episode.episode_number}">` :
                    '<i class="fas fa-film"></i>'
                }
                <div class="episode-overlay">
                    <i class="fas fa-play"></i>
                </div>
            </div>
            <div class="episode-info">
                <h3 class="episode-title">Эпизод ${episode.episode_number}</h3>
                <p class="episode-subtitle">${episode.title || 'Без названия'}</p>
            </div>
        `;
        
        card.addEventListener('click', () => playEpisodeConsume(index));
        grid.appendChild(card);
    });
    
    console.log(`✅ Displayed ${allEpisodes.length} episodes with Consumet IDs`);
}

function displayEpisodes() {
    const grid = document.getElementById('episodesGrid');
    
    if (!allEpisodes || allEpisodes.length === 0) {
        const episodeCount = currentAnime.episodes || 12;
        grid.innerHTML = '';
        
        for (let i = 1; i <= episodeCount; i++) {
            const card = document.createElement('div');
            card.className = 'episode-card';
            card.onclick = () => searchAndPlayEpisode(i);
            
            card.innerHTML = `
                <div class="episode-number">${i}</div>
                <div class="episode-title">Эпизод ${i}</div>
            `;
            
            grid.appendChild(card);
        }
        return;
    }
    
    grid.innerHTML = '';
    
    allEpisodes.forEach(episode => {
        const card = document.createElement('div');
        card.className = 'episode-card';
        card.onclick = () => searchAndPlayEpisode(episode.mal_id);
        
        card.innerHTML = `
            <div class="episode-number">${episode.mal_id}</div>
            <div class="episode-title">${episode.title || `Эпизод ${episode.mal_id}`}</div>
        `;
        
        grid.appendChild(card);
    });
}

async function loadRecommendations() {
    const container = document.getElementById('recommendationsGrid');
    
    try {
        console.log('🔮 Loading recommendations...');
        
        const recommendations = await animeAPI.getRecommendations(currentAnime.mal_id);
        
        container.classList.remove('loading');
        container.innerHTML = '';
        
        if (recommendations.length === 0) {
            container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">Нет рекомендаций</p>';
            return;
        }
        
        const topRecommendations = recommendations.slice(0, 6);
        
        topRecommendations.forEach(rec => {
            const anime = rec.entry;
            const normalized = animeAPI.normalizeAnime({
                mal_id: anime.mal_id,
                title: anime.title,
                images: anime.images,
                score: null,
                episodes: null,
                year: null,
                type: null,
                status: null,
                genres: []
            }, 'jikan');
            
            const card = createAnimeCard(normalized);
            container.appendChild(card);
        });
        
    } catch (error) {
        console.error('Failed to load recommendations:', error);
        container.classList.remove('loading');
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">Не удалось загрузить рекомендации</p>';
    }
}

function createAnimeCard(anime) {
    const card = document.createElement('div');
    card.className = 'anime-card';
    card.onclick = () => window.location.href = `anime.html?id=${anime.id}`;
    
    card.innerHTML = `
        <div class="anime-poster">
            ${anime.image ? 
                `<img src="${anime.image}" alt="${anime.title}" loading="lazy">` : 
                `<div style="width:100%;height:100%;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-size:48px;"><i class="fas fa-film"></i></div>`
            }
        </div>
        <div class="anime-info">
            <div class="anime-title" title="${anime.title}">${anime.title}</div>
        </div>
    `;
    
    return card;
}

async function scrollToPlayer() {
    const sourceBtn = document.getElementById('sourceBtn');
    sourceBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Поиск источника...';
    
    try {
        const searchResults = await videoSourcesAPI.searchAllSources(
            currentAnime.title,
            currentAnime.mal_id
        );
        
        if (searchResults.best) {
            const source = searchResults.best.source === 'anilibria' ? 'Anilibria' : 'Kodik';
            sourceBtn.innerHTML = `<i class="fas fa-check-circle"></i> Источник: ${source}`;
            sourceBtn.style.background = 'rgba(76, 175, 80, 0.2)';
            sourceBtn.style.borderColor = 'rgba(76, 175, 80, 0.5)';
            
            const episodesSection = document.getElementById('episodesSection');
            episodesSection.scrollIntoView({ behavior: 'smooth' });
        } else {
            sourceBtn.innerHTML = '<i class="fas fa-times-circle"></i> Источник: Не найден';
            sourceBtn.style.background = 'rgba(244, 67, 54, 0.2)';
            sourceBtn.style.borderColor = 'rgba(244, 67, 54, 0.5)';
            
            alert('Аниме не найдено в Anilibria и Kodik. Попробуйте поискать на других ресурсах.');
        }
    } catch (error) {
        console.error('Search error:', error);
        sourceBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Ошибка поиска';
        sourceBtn.style.background = 'rgba(244, 67, 54, 0.2)';
        sourceBtn.style.borderColor = 'rgba(244, 67, 54, 0.5)';
    }
}

async function playEpisodeConsume(episodeIndex) {
    const episode = allEpisodes[episodeIndex];
    
    console.log(`▶️ Playing episode ${episode.episode_number} via Consumet...`);
    console.log('Episode data:', episode);
    
    const playerSection = document.getElementById('playerSection');
    playerSection.style.display = 'block';
    playerSection.scrollIntoView({ behavior: 'smooth' });
    
    document.getElementById('currentEpisodeTitle').textContent = 
        `${currentAnime.title} - Эпизод ${episode.episode_number}`;
    
    showVideoOverlay('🔍 Получение источников...', 'Consumet API');
    
    try {
        const sources = await consumetAPI.getEpisodeSources(episode.consumet_id);
        
        if (!sources || !sources.sources || sources.sources.length === 0) {
            throw new Error('No sources found');
        }
        
        console.log('✅ Sources:', sources);
        
        const bestSource = consumetAPI.getBestQualitySource(sources.sources);
        
        if (!bestSource) {
            throw new Error('No HLS source available');
        }
        
        console.log('✅ Best source:', bestSource);
        
        showVideoOverlay('📺 Загрузка видео...', `Качество: ${bestSource.quality}`);
        await loadHLSVideo(bestSource.url, sources.sources);
        
        window.currentEpisodeIndex = episodeIndex;
        
        const infoElement = document.getElementById('currentEpisodeInfo');
        if (infoElement) {
            infoElement.textContent = `Эпизод ${episode.episode_number} из ${allEpisodes.length}`;
        }
        
        document.querySelectorAll('.episode-card').forEach((card, idx) => {
            card.classList.toggle('active-episode', idx === episodeIndex);
        });
        
    } catch (error) {
        console.error('❌ Playback error:', error);
        showVideoOverlay(
            '❌ Ошибка воспроизведения',
            error.message === 'No sources found' ? 
                'Источники не найдены. Попробуйте другой эпизод.' :
                'Убедитесь что localhost:3000 запущен',
            true
        );
    }
}

async function searchAndPlayEpisode(episodeNumber) {
    console.log(`🔍 Searching for episode ${episodeNumber}...`);
    
    const playerSection = document.getElementById('playerSection');
    playerSection.style.display = 'block';
    playerSection.scrollIntoView({ behavior: 'smooth' });
    
    document.getElementById('currentEpisodeTitle').textContent = 
        `${currentAnime.title} - Эпизод ${episodeNumber}`;
    
    showVideoOverlay('🔍 Поиск через Consumet API...', 'Gogoanime, Zoro и другие источники');
    
    try {
        let animeInfo = null;
        let episodeToPlay = null;
        
        if (currentAnime.mal_id) {
            console.log(`🔍 Trying LOCAL Consumet with MAL ID: ${currentAnime.mal_id}`);
            showVideoOverlay('🎬 Поиск на локальном сервере...', 'MAL ID: ' + currentAnime.mal_id);
            
            try {
                animeInfo = await consumetAPI.searchByMALId(currentAnime.mal_id);
                if (animeInfo && animeInfo.episodes && animeInfo.episodes.length > 0) {
                    episodeToPlay = animeInfo.episodes.find(ep => ep.number === episodeNumber);
                    console.log(`✓ Found anime via MAL ID, episodes: ${animeInfo.episodes.length}`);
                }
            } catch (e) {
                console.log('⚠️ MAL ID search failed, trying title search...');
            }
        }
        
        if (!episodeToPlay) {
            const searchTitles = [
                currentAnime.title,
                currentAnime.title_english,
                currentAnime.title_japanese
            ].filter(t => t);
            
            for (const title of searchTitles) {
                console.log(`🔍 Trying LOCAL Consumet with title: ${title}`);
                showVideoOverlay('🔍 Поиск на локальном сервере...', title);
                
                const searchResults = await consumetAPI.searchAnime(title);
                
                if (searchResults.results && searchResults.results.length > 0) {
                    const firstResult = searchResults.results[0];
                    console.log(`✓ Found: ${firstResult.title}`);
                    
                    animeInfo = await consumetAPI.getAnimeInfo(firstResult.id);
                    
                    if (animeInfo && animeInfo.episodes && animeInfo.episodes.length > 0) {
                        episodeToPlay = animeInfo.episodes.find(ep => ep.number === episodeNumber);
                        if (episodeToPlay) {
                            console.log(`✓ Found episode ${episodeNumber}`);
                            break;
                        }
                    }
                }
            }
        }
        
        if (episodeToPlay && episodeToPlay.id) {
            console.log(`✅ Playing from LOCAL Consumet: ${episodeToPlay.id}`);
            await playConsumetEpisode(episodeToPlay);
            return;
        }
        
        console.error('❌ Episode not found on local Consumet server');
        throw new Error(
            'Эпизод не найден на локальном сервере.\n\n' +
            'Убедитесь что:\n' +
            '1. Локальный Consumet сервер запущен (http://localhost:3000)\n' +
            '2. Аниме доступно в базе Anilist\n' +
            '3. Эпизод существует на Gogoanime/Zoro'
        );
        
    } catch (error) {
        console.error('❌ Failed to search episode:', error);
        showVideoOverlay('❌ Ошибка поиска', 
            error.message || 
            'Убедитесь что локальный Consumet сервер запущен:\n' +
            'http://localhost:3000'
        );
    }
}

async function loadHLSVideo(hlsUrl, allSources = []) {
    const videoElement = document.getElementById('videoElement');
    const videoContainer = document.getElementById('videoContainer');
    
    hideVideoOverlay();
    
    if (Hls.isSupported()) {
        if (window.hlsPlayer) {
            window.hlsPlayer.destroy();
        }
        
        const hls = new Hls({
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            enableWorker: true
        });
        
        hls.loadSource(hlsUrl);
        hls.attachMedia(videoElement);
        
        hls.on(Hls.Events.MANIFEST_PARSED, function() {
            console.log('✅ HLS manifest parsed');
            
            createQualitySelector(hls, allSources);
            
            videoElement.play().catch(e => {
                console.warn('Autoplay prevented:', e);
            });
        });
        
        hls.on(Hls.Events.ERROR, function(event, data) {
            if (data.fatal) {
                console.error('❌ HLS fatal error:', data);
                switch(data.type) {
                    case Hls.ErrorTypes.NETWORK_ERROR:
                        console.log('🔄 Network error, trying to recover...');
                        hls.startLoad();
                        break;
                    case Hls.ErrorTypes.MEDIA_ERROR:
                        console.log('🔄 Media error, trying to recover...');
                        hls.recoverMediaError();
                        break;
                    default:
                        showVideoOverlay('❌ Ошибка воспроизведения', 
                            'Не удалось загрузить видео. Попробуйте другой эпизод.', true);
                        break;
                }
            }
        });
        
        window.hlsPlayer = hls;
        
    } else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
        videoElement.src = hlsUrl;
        videoElement.addEventListener('loadedmetadata', function() {
            videoElement.play();
        });
    } else {
        showVideoOverlay('❌ HLS не поддерживается', 
            'Ваш браузер не поддерживает HLS потоковое видео', true);
    }
}

function createQualitySelector(hls, allSources) {
    const oldSelector = document.querySelector('.quality-selector');
    if (oldSelector) {
        oldSelector.remove();
    }
    
    const videoContainer = document.getElementById('videoContainer');
    const selector = document.createElement('div');
    selector.className = 'quality-selector';
    
    const levels = hls.levels;
    
    if (levels && levels.length > 1) {
        const autoBtn = document.createElement('button');
        autoBtn.className = 'quality-btn active';
        autoBtn.textContent = 'AUTO';
        autoBtn.onclick = () => {
            hls.currentLevel = -1;
            document.querySelectorAll('.quality-btn').forEach(btn => btn.classList.remove('active'));
            autoBtn.classList.add('active');
        };
        selector.appendChild(autoBtn);
        
        levels.forEach((level, index) => {
            const btn = document.createElement('button');
            btn.className = 'quality-btn';
            btn.textContent = `${level.height}p`;
            btn.onclick = () => {
                hls.currentLevel = index;
                document.querySelectorAll('.quality-btn').forEach(btn => btn.classList.remove('active'));
                btn.classList.add('active');
            };
            selector.appendChild(btn);
        });
        
        videoContainer.appendChild(selector);
    }
}

async function playConsumetEpisode(episode) {
    console.log('🎬 Playing from Consumet:', episode);
    
    try {
        showVideoOverlay('⏳ Загрузка видео...', 'Получение HLS ссылок');
        
        const sources = await consumetAPI.getEpisodeSources(episode.id);
        
        if (!sources || !sources.sources || sources.sources.length === 0) {
            throw new Error('Не удалось получить ссылку на видео');
        }
        
        const bestSource = consumetAPI.getBestQualitySource(sources.sources);
        
        if (!bestSource || !bestSource.url) {
            throw new Error('Не найдено качественного источника видео');
        }
        
        console.log(`🎥 Playing: ${bestSource.quality} - ${bestSource.url}`);
        
        await loadHLSVideo(bestSource.url, sources.sources);
        
    } catch (error) {
        console.error('Consumet playback error:', error);
        throw error;
    }
}

async function playAnilibriaEpisode(anilibriaData, episodeNumber) {
    console.log('📺 Playing from Anilibria...');
    
    try {
        const episodes = await videoSourcesAPI.getAnilibriaEpisodes(anilibriaData.code);
        
        if (episodes.length === 0) {
            throw new Error('Список серий недоступен');
        }
        
        const episode = episodes.find(ep => ep.episode === episodeNumber);
        
        if (!episode) {
            throw new Error(`Эпизод ${episodeNumber} не найден`);
        }
        
        const hlsURL = videoSourcesAPI.getAnilibriaHLSURL(episode);
        
        if (!hlsURL) {
            throw new Error('Не удалось получить ссылку на видео');
        }
        
        console.log('🎬 Playing HLS:', hlsURL);
        
        await playHLS(hlsURL);
        
    } catch (error) {
        console.error('Anilibria playback error:', error);
        throw error;
    }
}

async function playKodikEpisode(kodikData, episodeNumber) {
    console.log('🎬 Playing from Kodik...');
    
    try {
        const playerURL = videoSourcesAPI.getKodikPlayerURL(kodikData, episodeNumber);
        
        if (!playerURL) {
            throw new Error('Не удалось получить ссылку на плеер');
        }
        
        console.log('📺 Kodik player URL:', playerURL);
        
        await playIframe(playerURL);
        
    } catch (error) {
        console.error('Kodik playback error:', error);
        throw error;
    }
}

function closePlayer() {
    stopPlayback();
    document.getElementById('playerSection').style.display = 'none';
}

function previousEpisode() {
}

function nextEpisode() {
}

function showVideoOverlay(title, message) {
    const overlay = document.getElementById('videoOverlay');
    const overlayMessage = document.getElementById('overlayMessage');
    const torrentStats = document.getElementById('torrentStats');
    
    overlay.style.display = 'flex';
    overlayMessage.textContent = title;
    torrentStats.textContent = message;
}

function hideVideoOverlay() {
    document.getElementById('videoOverlay').style.display = 'none';
}

function playPreviousEpisode() {
    if (window.currentEpisodeIndex > 0) {
        playEpisodeConsume(window.currentEpisodeIndex - 1);
    }
}

function playNextEpisode() {
    if (window.currentEpisodeIndex < allEpisodes.length - 1) {
        playEpisodeConsume(window.currentEpisodeIndex + 1);
    }
}

document.addEventListener('keydown', function(e) {
    const videoElement = document.getElementById('videoElement');
    if (!videoElement) return;
    
    if (e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т') {
        playNextEpisode();
    }
    else if (e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') {
        playPreviousEpisode();
    }
});

function showError(message) {
    document.getElementById('loadingState').innerHTML = `
        <i class="fas fa-exclamation-triangle" style="font-size: 64px; color: #ff6b6b; margin-bottom: 20px;"></i>
        <p>${message}</p>
        <button onclick="location.href='../index.html'" style="margin-top: 20px; padding: 12px 24px; background: var(--primary); border: none; border-radius: 25px; color: white; cursor: pointer;">
            Вернуться на главную
        </button>
    `;
}

function searchTorrents() {
    const query = encodeURIComponent(`${currentAnime.title} 1080p`);
    window.open(`https://nyaa.si/?f=0&c=0_0&q=${query}`, '_blank');
}

console.log('✓ Anime page script loaded');
