document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Initializing AnimeStream...');
    
    await Promise.all([
        loadTrendingAnime(),
        loadTopRatedAnime(),
        loadAiringAnime(),
        loadRecommendations()
    ]);
    
    setupSearch();
});

async function loadTrendingAnime() {
    const container = document.getElementById('trendingAnime');
    
    try {
        const anime = await animeAPI.getPopularAnime(1, 12);
        displayAnimeGrid(container, anime, 'jikan');
    } catch (error) {
        console.error('Failed to load trending anime:', error);
        showError(container, 'Не удалось загрузить популярное аниме');
    }
}

async function loadTopRatedAnime() {
    const container = document.getElementById('topRatedAnime');
    
    try {
        const anime = await animeAPI.getTopAnime(1, 12);
        displayAnimeGrid(container, anime, 'jikan');
    } catch (error) {
        console.error('Failed to load top rated anime:', error);
        showError(container, 'Не удалось загрузить топ аниме');
    }
}

async function loadAiringAnime() {
    const container = document.getElementById('airingAnime');
    
    try {
        const anime = await animeAPI.getAiringAnime(1, 12);
        displayAnimeGrid(container, anime, 'jikan');
    } catch (error) {
        console.error('Failed to load airing anime:', error);
        showError(container, 'Не удалось загрузить текущее аниме');
    }
}

async function loadRecommendations() {
    const container = document.getElementById('recommendedAnime');
    
    try {
        const anime = await animeAPI.getRandomRecommendations(12);
        displayAnimeGrid(container, anime, 'jikan');
    } catch (error) {
        console.error('Failed to load recommendations:', error);
        showError(container, 'Не удалось загрузить рекомендации');
    }
}

function displayAnimeGrid(container, animeList, source = 'jikan') {
    container.classList.remove('loading');
    container.innerHTML = '';
    
    if (!animeList || animeList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3>Ничего не найдено</h3>
                <p>Попробуйте изменить параметры поиска</p>
            </div>
        `;
        return;
    }
    
    animeList.forEach(anime => {
        const normalized = animeAPI.normalizeAnime(anime, source);
        const card = createAnimeCard(normalized);
        container.appendChild(card);
    });
}

function createAnimeCard(anime) {
    const card = document.createElement('div');
    card.className = 'anime-card';
    card.onclick = () => openAnime(anime.id);
    
    const hasScore = anime.score && anime.score > 0;
    const status = anime.status === 'Currently Airing' ? 'Выходит' : 
                   anime.status === 'Finished Airing' ? 'Завершено' : anime.status;
    
    card.innerHTML = `
        <div class="anime-poster">
            ${anime.image ? 
                `<img src="${anime.image}" alt="${anime.title}" loading="lazy">` : 
                `<div style="width:100%;height:100%;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-size:48px;"><i class="fas fa-film"></i></div>`
            }
            ${hasScore ? 
                `<div class="anime-badge badge-score">
                    <i class="fas fa-star"></i> ${anime.score.toFixed(1)}
                </div>` : ''
            }
        </div>
        <div class="anime-info">
            <div class="anime-title" title="${anime.title}">${anime.title}</div>
            <div class="anime-meta">
                ${anime.type ? `<span><i class="fas fa-tv"></i> ${anime.type}</span>` : ''}
                ${anime.year ? `<span><i class="fas fa-calendar"></i> ${anime.year}</span>` : ''}
                ${anime.episodes ? `<span><i class="fas fa-play-circle"></i> ${anime.episodes} эп.</span>` : ''}
            </div>
        </div>
    `;
    
    return card;
}

function openAnime(animeId) {
    console.log('Opening anime:', animeId);
    window.location.href = `pages/anime.html?id=${animeId}`;
}

function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            performSearch();
        }
    });
}

function performSearch() {
    const query = document.getElementById('searchInput').value.trim();
    
    if (!query) {
        alert('Введите название аниме для поиска');
        return;
    }
    
    console.log('Searching for:', query);
    window.location.href = `pages/catalog.html?search=${encodeURIComponent(query)}`;
}

function showError(container, message) {
    container.classList.remove('loading');
    container.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-exclamation-triangle"></i>
            <h3>Ошибка</h3>
            <p>${message}</p>
        </div>
    `;
}

console.log('✓ Main script loaded');
