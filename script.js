const API_BASE_URL = 'https://equran.id/api/v2';

document.addEventListener('DOMContentLoaded', () => {
    // Determine which page we are on
    const surahGrid = document.getElementById('surahGrid');
    const verseList = document.getElementById('verseList');

    if (surahGrid) {
        initHomePage();
    } else if (verseList) {
        initDetailPage();
    }
});

/* =================== HOME PAGE LOGIC =================== */

let allSurahs = [];

async function initHomePage() {
    const searchInput = document.getElementById('searchInput');
    const retryBtn = document.getElementById('retryBtn');

    if (searchInput) {
        searchInput.addEventListener('input', handleSearch);
    }
    
    if (retryBtn) {
        retryBtn.addEventListener('click', fetchSurahs);
    }

    await fetchSurahs();
}

async function fetchSurahs() {
    toggleLoading(true);
    toggleError(false);
    
    try {
        const response = await fetch(`${API_BASE_URL}/surat`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const resData = await response.json();
        
        if (resData.code === 200) {
            allSurahs = resData.data;
            renderSurahCards(allSurahs);
        } else {
            throw new Error('API returned non-200 code');
        }
    } catch (error) {
        console.error('Error fetching Surahs:', error);
        toggleError(true);
    } finally {
        toggleLoading(false);
    }
}

function renderSurahCards(surahs) {
    const grid = document.getElementById('surahGrid');
    if (!grid) return;
    
    grid.innerHTML = ''; // Clear existing
    
    if (surahs.length === 0) {
        grid.innerHTML = '<p class="text-center w-full" style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted);">Tidak ada surat yang ditemukan.</p>';
        return;
    }
    
    surahs.forEach(surah => {
        const card = document.createElement('a');
        card.href = `surat.html?nomor=${surah.nomor}`;
        card.className = 'surah-card';
        
        card.innerHTML = `
            <div class="surah-number">${surah.nomor}</div>
            <div class="surah-info">
                <h3 class="surah-name">${surah.namaLatin}</h3>
                <p class="surah-translate">${surah.arti} • ${surah.jumlahAyat} Ayat</p>
            </div>
            <div class="surah-arabic">${surah.nama}</div>
        `;
        
        grid.appendChild(card);
    });
}

function handleSearch(e) {
    const searchTerm = e.target.value.toLowerCase().trim();
    
    if (!searchTerm) {
        renderSurahCards(allSurahs);
        return;
    }
    
    const filteredSurahs = allSurahs.filter(surah => 
        surah.namaLatin.toLowerCase().includes(searchTerm) || 
        surah.arti.toLowerCase().includes(searchTerm)
    );
    
    renderSurahCards(filteredSurahs);
}


/* =================== DETAIL PAGE LOGIC =================== */

let currentAudioVerseId = null;

async function initDetailPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const surahNumber = urlParams.get('nomor');
    const retryBtn = document.getElementById('retryBtn');
    
    // Redirect if no specific Surah is selected
    if (!surahNumber) {
        window.location.href = 'index.html';
        return;
    }
    
    if (retryBtn) {
        retryBtn.addEventListener('click', () => fetchSurahDetail(surahNumber));
    }
    
    // Setup Audio Player Events
    const globalAudio = document.getElementById('globalAudioPlayer');
    if (globalAudio) {
        globalAudio.addEventListener('ended', handleAudioEnded);
        globalAudio.addEventListener('pause', handleAudioPaused);
        globalAudio.addEventListener('play', handleAudioPlaying);
    }
    
    await fetchSurahDetail(surahNumber);
}

async function fetchSurahDetail(nomor) {
    toggleLoading(true);
    toggleError(false);
    
    try {
        const response = await fetch(`${API_BASE_URL}/surat/${nomor}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const resData = await response.json();
        
        if (resData.code === 200) {
            const surahData = resData.data;
            renderSurahHeader(surahData);
            renderVerses(surahData.ayat, surahData.audioFull);
            
            // Show content element
            document.getElementById('surahContent').classList.remove('hidden');
        } else {
            throw new Error('API returned non-200 code');
        }
    } catch (error) {
        console.error('Error fetching Surah detail:', error);
        toggleError(true);
    } finally {
        toggleLoading(false);
    }
}

function renderSurahHeader(surah) {
    const headerContainer = document.getElementById('surahHeader');
    if (!headerContainer) return;
    
    // Extract full audio URL (defaulting to the primary reciter e.g., '01')
    const fullAudioUrl = typeof surah.audioFull === 'object' && surah.audioFull['05'] ? surah.audioFull['05'] : 
                         (typeof surah.audioFull === 'object' && surah.audioFull['01'] ? surah.audioFull['01'] : '');
                         
    headerContainer.innerHTML = `
        <h1>${surah.namaLatin} (${surah.nama})</h1>
        <p>${surah.arti} • ${surah.jumlahAyat} Ayat • ${surah.tempatTurun}</p>
        
        ${fullAudioUrl ? `
            <div style="margin-top: 1.5rem;">
                <p style="margin-bottom: 0.5rem; font-size: 0.9rem; font-weight: 500;">Dengarkan Full Surat</p>
                <audio controls class="surah-audio-player">
                    <source src="${fullAudioUrl}" type="audio/mpeg">
                    Browser Anda tidak mendukung elemen audio.
                </audio>
            </div>
        ` : ''}
        
        <div class="surah-desc">
            ${surah.deskripsi}
        </div>
        
        ${surah.nomor !== 1 && surah.nomor !== 9 ? `
            <div class="bismillah">
                بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
            </div>
        ` : ''}
    `;
}

function renderVerses(ayatList) {
    const verseListContainer = document.getElementById('verseList');
    if (!verseListContainer) return;
    
    verseListContainer.innerHTML = '';
    
    ayatList.forEach(ayat => {
        // Find best audio source from the audio obj (01 to 05)
        // Typically 05 is Mishary Rashid Alafasy which is high quality
        const audioUrl = ayat.audio['05'] || ayat.audio['01'] || '';
        const verseId = `verse-${ayat.nomorAyat}`;
        
        const card = document.createElement('div');
        card.className = 'verse-card';
        card.id = verseId;
        
        card.innerHTML = `
            <div class="verse-header">
                <div class="verse-number">Ayat ${ayat.nomorAyat}</div>
                <div class="verse-actions">
                    ${audioUrl ? `
                        <button class="play-btn" data-audio="${audioUrl}" data-verseid="${verseId}" title="Play Audio" aria-label="Play Verse">
                            <i class="fa-solid fa-play"></i>
                        </button>
                    ` : ''}
                </div>
            </div>
            
            <div class="verse-arabic">${ayat.teksArab}</div>
            <div class="verse-latin">${ayat.teksLatin}</div>
            <div class="verse-translate">${ayat.teksIndonesia}</div>
        `;
        
        verseListContainer.appendChild(card);
    });
    
    // Attach event listeners to all play buttons
    const playButtons = document.querySelectorAll('.play-btn');
    playButtons.forEach(btn => {
        btn.addEventListener('click', handleVerseAudioClick);
    });
}


/* =================== AUDIO HANDLING =================== */

function handleVerseAudioClick(e) {
    const btn = e.currentTarget;
    const audioUrl = btn.getAttribute('data-audio');
    const verseId = btn.getAttribute('data-verseid');
    const globalAudio = document.getElementById('globalAudioPlayer');
    const icon = btn.querySelector('i');
    
    if (!globalAudio || !audioUrl) return;
    
    // If clicking the currently playing verse
    if (currentAudioVerseId === verseId) {
        if (!globalAudio.paused) {
            globalAudio.pause();
        } else {
            globalAudio.play();
        }
        return;
    }
    
    // Playing a new verse
    globalAudio.src = audioUrl;
    globalAudio.play();
    
    // Update State
    currentAudioVerseId = verseId;
    updateVerseStyles();
}

function updateVerseStyles() {
    // Reset all cards and buttons
    document.querySelectorAll('.verse-card').forEach(card => card.classList.remove('playing'));
    document.querySelectorAll('.play-btn i').forEach(icon => {
        icon.classList.remove('fa-pause');
        icon.classList.add('fa-play');
    });
    document.querySelectorAll('.play-btn').forEach(btn => btn.classList.remove('active'));
    
    if (currentAudioVerseId) {
        const activeCard = document.getElementById(currentAudioVerseId);
        if (activeCard) {
            activeCard.classList.add('playing');
            
            const btn = activeCard.querySelector('.play-btn');
            if (btn) {
                btn.classList.add('active');
                const i = btn.querySelector('i');
                i.classList.remove('fa-play');
                i.classList.add('fa-pause');
            }
        }
    }
}

function handleAudioEnded() {
    currentAudioVerseId = null;
    updateVerseStyles();
}

function handleAudioPaused() {
    if (currentAudioVerseId) {
        const activeCard = document.getElementById(currentAudioVerseId);
        if (activeCard) {
            const btn = activeCard.querySelector('.play-btn i');
            if (btn) {
                btn.classList.remove('fa-pause');
                btn.classList.add('fa-play');
            }
        }
    }
}

function handleAudioPlaying() {
    if (currentAudioVerseId) {
        const activeCard = document.getElementById(currentAudioVerseId);
        if (activeCard) {
            const btn = activeCard.querySelector('.play-btn i');
            if (btn) {
                btn.classList.remove('fa-play');
                btn.classList.add('fa-pause');
            }
        }
    }
}


/* =================== UTILS =================== */

function toggleLoading(show) {
    const loader = document.getElementById('loadingSpinner');
    const grid = document.getElementById('surahGrid');
    const content = document.getElementById('surahContent');
    
    if (loader) {
        if (show) {
            loader.classList.remove('hidden');
            if (grid) grid.classList.add('hidden');
            if (content) content.classList.add('hidden');
        } else {
            loader.classList.add('hidden');
            if (grid) grid.classList.remove('hidden');
            if (content && !document.getElementById('errorMessage').classList.contains('hidden') === false) {
                content.classList.remove('hidden');
            }
        }
    }
}

function toggleError(show) {
    const errorMsg = document.getElementById('errorMessage');
    const grid = document.getElementById('surahGrid');
    const content = document.getElementById('surahContent');
    
    if (errorMsg) {
        if (show) {
            errorMsg.classList.remove('hidden');
            if (grid) grid.classList.add('hidden');
            if (content) content.classList.add('hidden');
        } else {
            errorMsg.classList.add('hidden');
        }
    }
}
