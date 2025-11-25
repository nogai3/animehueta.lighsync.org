class VideoSourcesAPI {
    constructor() {
        this.kodikBaseURL = 'https://kodikapi.com';
        this.kodikToken = 'c08a214bde6fd6eb95bd3b959a93f50e';
        this.anilibriaBaseURL = 'https://api.anilibria.tv/v3';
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

    async searchKodik(title, options = {}) {
        const key = `kodik_search_${title}`;
        
        return this.getCached(key, async () => {
            try {
                const params = new URLSearchParams({
                    token: this.kodikToken,
                    title: title,
                    with_material_data: true,
                    ...options
                });
                
                const url = `${this.kodikBaseURL}/search?${params}`;
                console.log('🎬 Kodik request:', url);
                
                const response = await fetch(url);
                
                if (!response.ok) {
                    console.error('Kodik API error:', response.status, response.statusText);
                    return [];
                }
                
                const data = await response.json();
                console.log('🎬 Kodik response:', data);
                console.log('🎬 Kodik search results:', data.total);
                
                return data.results || [];
            } catch (error) {
                console.error('Kodik search error:', error);
                return [];
            }
        });
    }

    async getKodikEpisodes(animeId) {
        const key = `kodik_episodes_${animeId}`;
        
        return this.getCached(key, async () => {
            const params = new URLSearchParams({
                token: this.kodikToken,
                shikimori_id: animeId,
                with_episodes: true,
                with_material_data: true
            });
            
            const response = await fetch(`${this.kodikBaseURL}/search?${params}`);
            const data = await response.json();
            
            return data.results || [];
        });
    }

    async searchAnilibria(title) {
        const key = `anilibria_search_${title}`;
        
        return this.getCached(key, async () => {
            try {
                const params = new URLSearchParams({
                    filter: 'names,player,team,id,code',
                    limit: 10
                });
                
                const url = `${this.anilibriaBaseURL}/title/search?search=${encodeURIComponent(title)}&${params}`;
                console.log('📺 Anilibria request:', url);
                
                const response = await fetch(url);
                
                if (!response.ok) {
                    console.error('Anilibria API error:', response.status, response.statusText);
                    return [];
                }
                
                const data = await response.json();
                console.log('📺 Anilibria response:', data);
                console.log('📺 Anilibria search results:', data.list?.length || 0);
                
                return data.list || [];
            } catch (error) {
                console.error('Anilibria search error:', error);
                return [];
            }
        });
    }

    async getAnilibriaTitle(code) {
        const key = `anilibria_title_${code}`;
        
        return this.getCached(key, async () => {
            const params = new URLSearchParams({
                filter: 'id,code,names,description,player,team,genres,type'
            });
            
            const response = await fetch(
                `${this.anilibriaBaseURL}/title?code=${code}&${params}`
            );
            
            const data = await response.json();
            
            return data;
        });
    }

    async getAnilibriaEpisodes(code) {
        const key = `anilibria_episodes_${code}`;
        
        return this.getCached(key, async () => {
            try {
                const title = await this.getAnilibriaTitle(code);
                
                if (!title || !title.player) {
                    return [];
                }
                
                const episodes = [];
                
                if (title.player.list) {
                    for (const [episodeNum, episodeData] of Object.entries(title.player.list)) {
                        episodes.push({
                            episode: parseInt(episodeNum),
                            hls: episodeData.hls,
                            serie: episodeData.serie,
                            skips: episodeData.skips
                        });
                    }
                }
                
                return episodes.sort((a, b) => a.episode - b.episode);
                
            } catch (error) {
                console.error('Error getting Anilibria episodes:', error);
                return [];
            }
        });
    }

    async searchAllSources(title, malId = null) {
        console.log(`🔍 Searching in all sources for: ${title} (MAL ID: ${malId})`);
        
        const results = {
            kodik: [],
            anilibria: [],
            best: null
        };
        
        try {
            const searchPromises = [
                this.searchAnilibria(title).catch(err => {
                    console.error('Anilibria search error:', err);
                    return [];
                })
            ];
            
            if (malId) {
                searchPromises.push(
                    this.getKodikEpisodes(malId).catch(err => {
                        console.log('Kodik search by MAL ID failed, trying by title...');
                        return this.searchKodik(title).catch(err2 => {
                            console.error('Kodik search error:', err2);
                            return [];
                        });
                    })
                );
            } else {
                searchPromises.push(
                    this.searchKodik(title).catch(err => {
                        console.error('Kodik search error:', err);
                        return [];
                    })
                );
            }
            
            const [anilibriaResults, kodikResults] = await Promise.all(searchPromises);
            
            results.kodik = kodikResults;
            results.anilibria = anilibriaResults;
            
            if (anilibriaResults.length > 0) {
                results.best = {
                    source: 'anilibria',
                    data: anilibriaResults[0]
                };
            } else if (kodikResults.length > 0) {
                results.best = {
                    source: 'kodik',
                    data: kodikResults[0]
                };
            }
            
            console.log(`✓ Found in Kodik: ${kodikResults.length}, Anilibria: ${anilibriaResults.length}`);
            
        } catch (error) {
            console.error('Search error:', error);
        }
        
        return results;
    }

    getKodikPlayerURL(kodikResult, episode = 1) {
        if (!kodikResult || !kodikResult.link) {
            return null;
        }
        
        let playerURL = kodikResult.link;
        
        if (episode && episode > 1) {
            playerURL += `?episode=${episode}`;
        }
        
        return playerURL;
    }

    getAnilibriaHLSURL(episodeData) {
        if (!episodeData || !episodeData.hls) {
            return null;
        }
        
        const qualities = ['fhd', 'hd', 'sd'];
        
        for (const quality of qualities) {
            if (episodeData.hls[quality]) {
                return `https://cache.libria.fun${episodeData.hls[quality]}`;
            }
        }
        
        return null;
    }

    getAnilibriaDirectURL(code, episode) {
        return `https://www.anilibria.tv/release/${code}.html?episode=${episode}`;
    }

    clearCache() {
        this.cache.clear();
        console.log('🧹 Video sources cache cleared');
    }

    normalizeKodikResult(result) {
        return {
            id: result.id,
            title: result.title || result.title_orig,
            titleRu: result.title,
            titleEn: result.title_orig,
            year: result.year,
            type: result.type,
            episodes: result.episodes_count,
            lastEpisode: result.last_episode,
            translation: result.translation?.title,
            link: result.link,
            shikimoriId: result.shikimori_id,
            quality: result.quality,
            source: 'kodik'
        };
    }

    normalizeAnilibriaResult(result) {
        return {
            id: result.id,
            code: result.code,
            title: result.names?.ru || result.names?.en,
            titleRu: result.names?.ru,
            titleEn: result.names?.en,
            episodesCount: result.player?.episodes?.last || 0,
            team: result.team?.voice?.join(', '),
            poster: result.posters?.original?.url,
            source: 'anilibria'
        };
    }
}

window.videoSourcesAPI = new VideoSourcesAPI();
console.log('✓ Video Sources API loaded (Kodik + Anilibria)');
