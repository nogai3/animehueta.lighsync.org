class AnimeAPI {
    constructor() {
        this.jikanBaseURL = 'https://api.jikan.moe/v4';
        this.anilistBaseURL = 'https://graphql.anilist.co';
        this.cache = new Map();
        this.cacheExpiry = 30 * 60 * 1000;
    }

    async getCached(key, fetchFunction) {
        const cached = this.cache.get(key);
        
        if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
            console.log(`📦 From cache: ${key}`);
            return cached.data;
        }
        
        console.log(`🌐 Fetching: ${key}`);
        const data = await fetchFunction();
        
        this.cache.set(key, {
            data,
            timestamp: Date.now()
        });
        
        return data;
    }

    async getTopAnime(page = 1, limit = 12) {
        const key = `top_anime_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/top/anime?page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async getPopularAnime(page = 1, limit = 12) {
        const key = `popular_anime_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/top/anime?filter=bypopularity&page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async getAiringAnime(page = 1, limit = 12) {
        const key = `airing_anime_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/seasons/now?page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async searchAnime(query, page = 1, limit = 20) {
        const key = `search_${query}_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/anime?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async getAnimeById(id) {
        const key = `anime_${id}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(`${this.jikanBaseURL}/anime/${id}/full`);
            const data = await response.json();
            return data.data;
        });
    }

    async getAnimeEpisodes(id, page = 1) {
        const key = `episodes_${id}_${page}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/anime/${id}/episodes?page=${page}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async getRecommendations(id) {
        const key = `recommendations_${id}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/anime/${id}/recommendations`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async queryAniList(query, variables = {}) {
        const response = await fetch(this.anilistBaseURL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                query,
                variables
            })
        });
        
        const data = await response.json();
        return data.data;
    }

    async getAniListTrending(page = 1, perPage = 12) {
        const key = `anilist_trending_${page}_${perPage}`;
        
        return this.getCached(key, async () => {
            const query = `
                query ($page: Int, $perPage: Int) {
                    Page(page: $page, perPage: $perPage) {
                        media(type: ANIME, sort: TRENDING_DESC) {
                            id
                            idMal
                            title {
                                romaji
                                english
                                native
                            }
                            coverImage {
                                large
                                extraLarge
                            }
                            averageScore
                            episodes
                            season
                            seasonYear
                            format
                            status
                            genres
                            description
                        }
                    }
                }
            `;
            
            const data = await this.queryAniList(query, { page, perPage });
            return data.Page.media;
        });
    }

    async getRandomRecommendations(count = 12) {
        const key = `random_recommendations_${count}`;
        
        return this.getCached(key, async () => {
            const popular = await this.getPopularAnime(1, 50);
            const shuffled = popular.sort(() => 0.5 - Math.random());
            return shuffled.slice(0, count);
        });
    }

    async getAnimeByGenre(genre, page = 1, limit = 20) {
        const key = `genre_${genre}_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/anime?genres=${genre}&page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    async getAnimeBySeason(year, season, page = 1, limit = 20) {
        const key = `season_${year}_${season}_${page}_${limit}`;
        
        return this.getCached(key, async () => {
            const response = await fetch(
                `${this.jikanBaseURL}/seasons/${year}/${season}?page=${page}&limit=${limit}`
            );
            const data = await response.json();
            return data.data || [];
        });
    }

    clearCache() {
        this.cache.clear();
        console.log('🧹 Cache cleared');
    }

    normalizeAnime(anime, source = 'jikan') {
        if (source === 'jikan') {
            return {
                id: anime.mal_id,
                title: anime.title || anime.title_english || 'Без названия',
                image: anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url,
                score: anime.score,
                episodes: anime.episodes,
                year: anime.year || anime.aired?.prop?.from?.year,
                type: anime.type,
                status: anime.status,
                genres: anime.genres?.map(g => g.name) || [],
                synopsis: anime.synopsis,
                trailer: anime.trailer?.youtube_id,
                source: 'MyAnimeList'
            };
        } else if (source === 'anilist') {
            return {
                id: anime.idMal,
                title: anime.title?.english || anime.title?.romaji || 'Без названия',
                image: anime.coverImage?.extraLarge || anime.coverImage?.large,
                score: anime.averageScore ? anime.averageScore / 10 : null,
                episodes: anime.episodes,
                year: anime.seasonYear,
                type: anime.format,
                status: anime.status,
                genres: anime.genres || [],
                synopsis: anime.description?.replace(/<[^>]*>/g, ''),
                source: 'AniList'
            };
        }
        
        return anime;
    }
}

window.animeAPI = new AnimeAPI();
console.log('✓ API Manager loaded');
