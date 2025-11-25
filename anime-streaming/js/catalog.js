let currentPage = 1;
let currentFilters = {
    search: '',
    type: '',
    status: '',
    sort: 'popularity'
};

document.addEventListener('DOMContentLoaded', () => {
    console.log('📚 Initializing Catalog...');
    
    loadFromURL();
    loadCatalog();
    
    document.getElementById('searchFilter').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            applyFilters();
        }
    });
});

function loadFromURL() {
    const params = new URLSearchParams(window.location.search);
    
    if (params.has('search')) {
        currentFilters.search = params.get('search');
        document.getElementById('searchFilter').value = currentFilters.search;
    }
    
    if (params.has('type')) {
        currentFilters.type = params.get('type');
        document.getElementById('typeFilter').value = currentFilters.type;
    }
    
    if (params.has('status')) {
        currentFilters.status = params.get('status');
        document.getElementById('statusFilter').value = currentFilters.status;
    }
    
    if (params.has('sort')) {
        currentFilters.sort = params.get('sort');
        document.getElementById('sortFilter').value = currentFilters.sort;
    }
    
    if (params.has('page')) {
        currentPage = parseInt(params.get('page')) || 1;
    }
}

async function loadCatalog() {
    const container = document.getElementById('catalogGrid');
    const pagination = document.getElementById('pagination');
    
    container.classList.add('loading');
    container.innerHTML = '<div class="loader"></div>';
    pagination.style.display = 'none';
    
    try {
        let anime = [];
        
        if (currentFilters.search) {
            anime = await animeAPI.searchAnime(currentFilters.search, currentPage, 20);
        } 
        else {
            if (currentFilters.sort === 'rating') {
                anime = await animeAPI.getTopAnime(currentPage, 20);
            } else if (currentFilters.sort === 'recent') {
                anime = await animeAPI.getAiringAnime(currentPage, 20);
            } else {
                anime = await animeAPI.getPopularAnime(currentPage, 20);
            }
        }
        
        if (currentFilters.type) {
            anime = anime.filter(a => 
                a.type?.toLowerCase() === currentFilters.type.toLowerCase()
            );
        }
        
        if (currentFilters.status) {
            anime = anime.filter(a => {
                const status = a.status?.toLowerCase() || '';
                if (currentFilters.status === 'airing') {
                    return status.includes('airing');
                } else if (currentFilters.status === 'complete') {
                    return status.includes('finished');
                } else if (currentFilters.status === 'upcoming') {
                    return status.includes('upcoming') || status.includes('not yet aired');
                }
                return true;
            });
        }
        
        updateResultsCount(anime.length);
        
        displayCatalog(container, anime);
        
        updatePagination();
        pagination.style.display = 'flex';
        
    } catch (error) {
        console.error('Failed to load catalog:', error);
        showError(container, 'Не удалось загрузить каталог');
    }
}

function displayCatalog(container, animeList) {
    container.classList.remove('loading');
    container.innerHTML = '';
    
    if (!animeList || animeList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <h3>Ничего не найдено</h3>
                <p>Попробуйте изменить параметры поиска или фильтры</p>
            </div>
        `;
        return;
    }
    
    animeList.forEach(anime => {
        const normalized = animeAPI.normalizeAnime(anime, 'jikan');
        const card = createAnimeCard(normalized);
        container.appendChild(card);
    });
}

function createAnimeCard(anime) {
    const card = document.createElement('div');
    card.className = 'anime-card';
    card.onclick = () => openAnime(anime.id);
    
    const hasScore = anime.score && anime.score > 0;
    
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
    window.location.href = `anime.html?id=${animeId}`;
}

function applyFilters() {
    currentFilters.search = document.getElementById('searchFilter').value.trim();
    currentFilters.type = document.getElementById('typeFilter').value;
    currentFilters.status = document.getElementById('statusFilter').value;
    currentFilters.sort = document.getElementById('sortFilter').value;
    currentPage = 1;
    
    updateURL();
    loadCatalog();
}

function resetFilters() {
    document.getElementById('searchFilter').value = '';
    document.getElementById('typeFilter').value = '';
    document.getElementById('statusFilter').value = '';
    document.getElementById('sortFilter').value = 'popularity';
    
    currentFilters = {
        search: '',
        type: '',
        status: '',
        sort: 'popularity'
    };
    currentPage = 1;
    
    updateURL();
    loadCatalog();
}

function goToPage(direction) {
    if (direction === 'prev' && currentPage > 1) {
        currentPage--;
    } else if (direction === 'next') {
        currentPage++;
    }
    
    updateURL();
    loadCatalog();
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateURL() {
    const params = new URLSearchParams();
    
    if (currentFilters.search) params.set('search', currentFilters.search);
    if (currentFilters.type) params.set('type', currentFilters.type);
    if (currentFilters.status) params.set('status', currentFilters.status);
    if (currentFilters.sort) params.set('sort', currentFilters.sort);
    if (currentPage > 1) params.set('page', currentPage);
    
    const newURL = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState({}, '', newURL);
}

function updateResultsCount(count) {
    const counter = document.getElementById('resultsCount');
    counter.textContent = `Найдено: ${count} аниме`;
}

function updatePagination() {
    const pageInfo = document.getElementById('pageInfo');
    pageInfo.textContent = `Страница ${currentPage}`;
    
    const prevBtn = document.querySelector('.pagination button:first-child');
    prevBtn.disabled = currentPage === 1;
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

console.log('✓ Catalog script loaded');
