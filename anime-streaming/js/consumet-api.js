class ConsumetAPI {
    constructor() {
        this.baseURL = 'http://localhost:3000';
        this.provider = 'gogoanime';
        this.cache = new Map();
        this.cacheExpiry = 30 * 60 * 1000;
        this.aniZipAPI = null;
    }
    
    initAniZip() {
        if (!this.aniZipAPI && typeof AniZipAPI !== 'undefined') {
            this.aniZipAPI = new AniZipAPI();
            console.log('✅ AniZip API initialized');
        }
    }

    getCached(key, fetchFunction) {
        const cached = this.cache.get(key);
        
        if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
            console.log(`📦 Cache hit: ${key}`);
            return Promise.resolve(cached.data);
        }
        
        console.log(`🔄 Cache miss: ${key}`);
        return fetchFunction().then(data => {
            this.cache.set(key, {
                data,
                timestamp: Date.now()
            });
            return data;
        });
    }

    async searchAnime(query) {
        const key = `search_${query}`;
        
        return this.getCached(key, async () => {
            try {
                const url = `${this.baseURL}/meta/anilist/${encodeURIComponent(query)}`;
                console.log('🔍 Consumet search:', url);
                
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);
                
                const response = await fetch(url, { 
                    signal: controller.signal,
                    headers: {
                        'Accept': 'application/json'
                    }
                });
                
                clearTimeout(timeoutId);
                
                if (!response.ok) {
                    console.error('Consumet API error:', response.status);
                    return { results: [] };
                }
                
                const data = await response.json();
                console.log('✓ Consumet results:', data.results?.length || 0);
                
                return data;
            } catch (error) {
                if (error.name === 'AbortError') {
                    console.error('Consumet search timeout (8s)');
                } else {
                    console.error('Consumet search error:', error);
                }
                return { results: [] };
            }
        });
    }

    async getAnimeInfo(animeId) {
        const key = `info_${animeId}`;
        
        return this.getCached(key, async () => {
            try {
                const url = `${this.baseURL}/meta/anilist/info/${animeId}?provider=${this.provider}`;
                console.log('📖 Consumet info:', url);
                
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000);
                
                const response = await fetch(url, { 
                    signal: controller.signal,
                    headers: {
                        'Accept': 'application/json'
                    }
                });
                
                clearTimeout(timeoutId);
                
                if (!response.ok) {
                    console.error('Consumet API error:', response.status);
                    return null;
                }
                
                const data = await response.json();
                console.log('✓ Anime info:', data.title);
                
                return data;
            } catch (error) {
                if (error.name === 'AbortError') {
                    console.error('Consumet info timeout (8s)');
                } else {
                    console.error('Consumet info error:', error);
                }
                return null;
            }
        });
    }

    async getEpisodeSources(episodeId, server = 'gogocdn') {
        const key = `sources_${episodeId}_${server}`;
        
        return this.getCached(key, async () => {
            try {
                const url = `${this.baseURL}/meta/anilist/watch/${episodeId}?provider=${this.provider}`;
                console.log('🎬 Consumet sources:', url);
                
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 15000);
                
                const response = await fetch(url, { 
                    signal: controller.signal,
                    headers: {
                        'Accept': 'application/json'
                    }
                });
                
                clearTimeout(timeoutId);
                
                if (!response.ok) {
                    console.error('Consumet API error:', response.status);
                    return null;
                }
                
                const data = await response.json();
                console.log('✓ Episode sources:', data);
                
                return data;
            } catch (error) {
                if (error.name === 'AbortError') {
                    console.error('Consumet sources timeout (15s)');
                } else {
                    console.error('Consumet sources error:', error);
                }
                return null;
            }
        });
    }

    getBestQualitySource(sources) {
        if (!sources || sources.length === 0) return null;
        
        const priorities = ['1080p', '1080', '720p', '720', '480p', '480', '360p', '360', 'default', 'backup'];
        
        for (const quality of priorities) {
            const source = sources.find(s => 
                s.quality?.toLowerCase() === quality.toLowerCase() && 
                s.isM3U8
            );
            if (source) {
                console.log(`✓ Selected quality: ${source.quality}`);
                return source;
            }
        }
        
        const m3u8Source = sources.find(s => s.isM3U8);
        if (m3u8Source) {
            console.log(`✓ Selected fallback: ${m3u8Source.quality}`);
            return m3u8Source;
        }
        
        return sources[0];
    }

    async getEpisodeServers(episodeId) {
        try {
            const url = `${this.baseURL}/anime/${this.provider}/servers/${encodeURIComponent(episodeId)}`;
            console.log('🖥️ Consumet servers:', url);
            
            const response = await fetch(url);
            
            if (!response.ok) {
                console.error('Consumet API error:', response.status);
                return [];
            }
            
            const data = await response.json();
            console.log('✓ Available servers:', data);
            
            return data;
        } catch (error) {
            console.error('Consumet servers error:', error);
            return [];
        }
    }

    async searchByMALId(malId) {
        console.log(`🔍 Searching by MAL ID: ${malId}`);
        
        try {
            const url = `${this.baseURL}/meta/anilist/info/${malId}?provider=${this.provider}`;
            console.log('📡 Method 1: Direct Consumet search:', url);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);
            
            const response = await fetch(url, { 
                signal: controller.signal,
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                console.warn('⚠️ Method 1 failed, trying AniZip fallback...');
                throw new Error(`Consumet failed: ${response.status}`);
            }
            
            const data = await response.json();
            console.log('✅ Method 1 success:', data.title);
            return data;
            
        } catch (error) {
            console.log('📡 Method 2: AniZip fallback...');
            
            this.initAniZip();
            if (!this.aniZipAPI) {
                console.error('❌ AniZip API not available');
                return null;
            }
            
            const mapping = await this.aniZipAPI.getByMALId(malId);
            if (!mapping || !mapping.mappings) {
                console.error('❌ AniZip mapping not found for MAL ID:', malId);
                return null;
            }
            
            const anilistId = mapping.mappings.anilist_id;
            if (!anilistId) {
                console.error('❌ No Anilist ID in mapping');
                return null;
            }
            
            console.log(`✅ AniZip found Anilist ID: ${anilistId}`);
            
            try {
                const anilistData = await this.getAnimeInfo(anilistId);
                if (anilistData) {
                    console.log('✅ Method 2 success via AniZip!');
                    anilistData._aniZipMapping = mapping;
                    return anilistData;
                }
            } catch (innerError) {
                console.error('❌ Failed to get anime info by Anilist ID:', innerError);
            }
            
            return null;
        }
    }

    clearCache() {
        this.cache.clear();
        console.log('🗑️ Cache cleared');
    }

    setProvider(provider) {
        console.log(`🔄 Switching provider: ${this.provider} → ${provider}`);
        this.provider = provider;
        this.clearCache();
    }

    getAvailableProviders() {
        return [
            { id: 'gogoanime', name: 'Gogoanime', quality: 'high' },
            { id: 'zoro', name: 'Zoro', quality: 'high' },
            { id: '9anime', name: '9anime', quality: 'medium' },
            { id: 'animepahe', name: 'AnimePahe', quality: 'medium' }
        ];
    }
}

console.log('✓ Consumet API script loaded');
