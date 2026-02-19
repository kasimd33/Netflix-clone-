const API_KEY = '4a03ecf7';
const BASE_URL = 'https://www.omdbapi.com/';

// Optional: Add your TMDB API key for automatic trailer lookup (get free at themoviedb.org)
const TMDB_API_KEY = ''; // e.g. 'your_tmdb_key_here'

// Curated trailer map: IMDb ID -> YouTube video ID (for movies without TMDB)
const TRAILER_MAP = {
  'tt1375666': 'YoHD9XEInc0',   // Inception
  'tt0499549': '5PSNL1qE6VY',   // Avatar
  'tt0133093': '9ix7TUGVYIo',   // The Matrix
  'tt0816692': 'zSWdZVtXY7o',   // Interstellar
  'tt0848228': 'hIR8Ar-Z4hw',   // The Avengers
  'tt1345836': '2vxHxM1UWdc',   // The Dark Knight Rises
  'tt0137523': 'SUXWAEX2jlg',   // Fight Club
  'tt0111161': '6hB3S9bIaco',   // The Shawshank Redemption
  'tt0076759': '1g3_CFmnU7k',   // Star Wars IV
  'tt0068646': 'sY1S34973zA',   // The Godfather
  'tt0167260': 'ZCfqKlK1Jxk',   // LOTR: Two Towers
  'tt0120737': 'r5X-hFf6Bwo',   // LOTR: Fellowship
  'tt0167261': 'YhEu4CET2LI',   // LOTR: Return
  'tt2386490': 'IqZzfrMzF7c',   // How to Train Your Dragon 2
  'tt0361748': 'wnRHZSUJcTA',   // Inglourious Basterds
  'tt1853728': '7QGO5gSbbbY',   // Django Unchained
  'tt0468569': 'EXeTwQWrcwY',   // The Dark Knight
  'tt0114709': 'bMiZt73k9UA',   // Toy Story
  'tt2975590': '1S2fM2kE9Yo',   // Batman v Superman
  'tt0451279': 'wUn05hdphZY',   // Wonder Woman
  'tt1825683': 'xKJmEC5gyOk',   // Black Panther
  'tt4154756': 'QwievZ1Tx-8',   // Avengers: Infinity War
  'tt4154796': 'TcMKFSELRF8',   // Avengers: Endgame
  'tt0107362': 'g7pY6o3Lqq8',   // Last Action Hero
  'tt0318155': '2Q0XgGdvFGU',   // Looney Tunes: Back in Action
  'tt15600222': '6l60hxVW6_0',  // An Action Hero
};

// Trailer cache: imdbID -> youtubeId
const trailerCache = new Map();

// Current movie shown in hero
let currentHeroMovie = null;

// Search terms for each category
const CATEGORIES = {
  trending: ['inception', 'avatar', 'matrix', 'interstellar', 'avengers'],
  action: 'action',
  comedy: 'comedy',
  scifi: 'sci fi',
  thriller: 'thriller',
};

// Fetch movies from OMDb API
async function searchMovies(query, type = 'movie') {
  const url = `${BASE_URL}?apikey=${API_KEY}&s=${encodeURIComponent(query)}&type=${type}`;
  const res = await fetch(url);
  const data = await res.json();
  return data.Search || [];
}

// Fetch full movie details by IMDb ID
async function getMovieDetails(imdbID) {
  const url = `${BASE_URL}?apikey=${API_KEY}&i=${imdbID}`;
  const res = await fetch(url);
  return res.json();
}

// Get trailer YouTube ID: curated map -> TMDB -> fallback
async function getTrailerId(movie) {
  const imdbID = movie.imdbID || movie.imdbId;
  if (!imdbID) return null;

  if (trailerCache.has(imdbID)) return trailerCache.get(imdbID);

  if (TRAILER_MAP[imdbID]) {
    trailerCache.set(imdbID, TRAILER_MAP[imdbID]);
    return TRAILER_MAP[imdbID];
  }

  if (TMDB_API_KEY) {
    try {
      const findRes = await fetch(`https://api.themoviedb.org/3/find/${imdbID}?external_source=imdb_id&api_key=${TMDB_API_KEY}`);
      const findData = await findRes.json();
      const tmdbId = findData.movie_results?.[0]?.id;
      if (tmdbId) {
        const vidRes = await fetch(`https://api.themoviedb.org/3/movie/${tmdbId}/videos?api_key=${TMDB_API_KEY}&language=en-US`);
        const vidData = await vidRes.json();
        const trailer = vidData.results?.find(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
        if (trailer?.key) {
          trailerCache.set(imdbID, trailer.key);
          return trailer.key;
        }
      }
    } catch (_) {}
  }

  return null;
}

// Create movie card HTML
function createMovieCard(movie, skeleton = false) {
  if (skeleton) {
    return `
      <div class="movie-card skeleton" data-id="">
        <div class="placeholder">Loading...</div>
      </div>
    `;
  }
  const poster = movie.Poster && movie.Poster !== 'N/A' ? movie.Poster : null;
  return `
    <div class="movie-card" data-id="${movie.imdbID}" data-title="${movie.Title}">
      ${poster 
        ? `<img src="${poster}" alt="${movie.Title}" loading="lazy">` 
        : `<div class="placeholder">${movie.Title}</div>`
      }
      <div class="card-info">
        <h3>${movie.Title}</h3>
        <span>${movie.Year || ''}</span>
      </div>
    </div>
  `;
}

// Populate a row with movies
async function populateRow(rowId, searchQuery) {
  const container = document.getElementById(`cards-${rowId}`);
  if (!container) return;

  // Show skeletons while loading
  container.innerHTML = Array(8).fill(0).map(() => createMovieCard({}, true)).join('');

  let movies = [];
  if (Array.isArray(searchQuery)) {
    const results = await Promise.all(searchQuery.map(q => searchMovies(q)));
    const seen = new Set();
    movies = results.flat().filter(m => {
      if (seen.has(m.imdbID)) return false;
      seen.add(m.imdbID);
      return true;
    });
  } else {
    movies = await searchMovies(searchQuery);
  }

  if (movies.length === 0) {
    container.innerHTML = '<div class="movie-card"><div class="placeholder">No results</div></div>';
    return;
  }

  container.innerHTML = movies.slice(0, 15).map(m => createMovieCard(m)).join('');
  initRowScroll(rowId);
  initCardClicks(rowId);
}

// Initialize scroll buttons for a row (use event delegation to avoid duplicate listeners)
const scrollHandlers = new Map();

function initRowScroll(rowId) {
  const row = document.getElementById(`row-${rowId}`);
  if (!row || scrollHandlers.has(rowId)) return;

  const scrollContainer = row.querySelector('.row-scroll');
  const scrollLeftBtn = row.querySelector('.scroll-left');
  const scrollRightBtn = row.querySelector('.scroll-right');
  if (!scrollContainer || !scrollLeftBtn || !scrollRightBtn) return;

  const scrollAmount = 320;
  const handler = (dir) => () => scrollContainer.scrollBy({ left: dir * scrollAmount, behavior: 'smooth' });

  scrollLeftBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handler(-1)();
  });
  scrollRightBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handler(1)();
  });
  scrollHandlers.set(rowId, true);
}

// Handle movie card click - open player and update hero
function initCardClicks(rowId) {
  const cards = document.querySelectorAll(`#cards-${rowId} .movie-card:not(.skeleton)`);
  cards.forEach(card => {
    card.addEventListener('click', async () => {
      const id = card.dataset.id;
      if (!id) return;
      const details = await getMovieDetails(id);
      updateHero(details);
      openPlayer(details);
    });
  });
}

// Update hero section with movie details
function updateHero(movie) {
  currentHeroMovie = movie;
  const heroBackdrop = document.querySelector('.hero-backdrop');
  const heroTitle = document.getElementById('heroTitle');
  const heroDescription = document.getElementById('heroDescription');

  if (movie.Poster && movie.Poster !== 'N/A') {
    heroBackdrop.style.backgroundImage = `url(${movie.Poster})`;
  } else {
    heroBackdrop.style.backgroundImage = 'none';
  }

  heroTitle.textContent = movie.Title || 'Unknown';
  heroDescription.textContent = movie.Plot || 'No description available.';
}

// Initialize hero with first featured movie
async function initHero() {
  const movies = await searchMovies('inception');
  if (movies.length > 0) {
    const details = await getMovieDetails(movies[0].imdbID);
    updateHero(details);
  } else {
    currentHeroMovie = null;
    document.getElementById('heroTitle').textContent = 'Welcome to NetFlix';
    document.getElementById('heroDescription').textContent = 'Discover thousands of movies and TV shows. Start exploring now.';
  }
  initHeroButtons();
}

// Wire Play and More Info buttons to current hero movie
function initHeroButtons() {
  const playBtn = document.querySelector('.hero-actions .btn-play');
  const infoBtn = document.querySelector('.hero-actions .btn-info');

  playBtn?.addEventListener('click', () => {
    if (currentHeroMovie) openPlayer(currentHeroMovie);
  });

  infoBtn?.addEventListener('click', () => {
    if (currentHeroMovie) showMovieModal(currentHeroMovie);
  });
}

// Video player - open with trailer
async function openPlayer(movie) {
  const overlay = document.getElementById('playerOverlay');
  const iframe = document.getElementById('playerIframe');
  const placeholder = document.getElementById('playerPlaceholder');
  const poster = document.getElementById('playerPoster');
  const titleEl = document.getElementById('playerTitle');
  const ytLink = document.getElementById('playerYoutubeLink');

  overlay?.classList.add('active');
  document.body.style.overflow = 'hidden';
  iframe.classList.add('hidden');
  placeholder.classList.remove('hidden');

  const youtubeId = await getTrailerId(movie);
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent((movie.Title || '') + ' trailer')}`;
  ytLink.href = ytSearchUrl;
  titleEl.textContent = movie.Title || 'Unknown';

  if (movie.Poster && movie.Poster !== 'N/A') {
    poster.style.backgroundImage = `url(${movie.Poster})`;
  } else {
    poster.style.backgroundImage = 'none';
  }

  if (youtubeId) {
    iframe.src = `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`;
    iframe.classList.remove('hidden');
    placeholder.classList.add('hidden');
  }
}

function closePlayer() {
  const overlay = document.getElementById('playerOverlay');
  const iframe = document.getElementById('playerIframe');
  overlay?.classList.remove('active');
  document.body.style.overflow = '';
  iframe.src = '';
  iframe.classList.add('hidden');
}

// Movie details modal
function showMovieModal(movie) {
  const modal = document.getElementById('movieModal');
  if (!modal) return;
  modal.dataset.movieId = movie.imdbID;
  modal.classList.add('active');
  modal.querySelector('.modal-backdrop')?.style.setProperty('background-image', movie.Poster && movie.Poster !== 'N/A' ? `url(${movie.Poster})` : 'none');
  modal.querySelector('.modal-title')?.replaceChildren(movie.Title || 'Unknown');
  modal.querySelector('.modal-plot')?.replaceChildren(movie.Plot || 'No description available.');
  modal.querySelector('.modal-meta')?.replaceChildren(
    [movie.Year, movie.Rated, movie.Runtime, movie.Genre].filter(Boolean).join(' • ')
  );
  modal.querySelector('.modal-imdb')?.setAttribute('href', `https://www.imdb.com/title/${movie.imdbID}`);
}

function closeMovieModal() {
  document.getElementById('movieModal')?.classList.remove('active');
}

// Search functionality
function initSearch() {
  const searchBtn = document.querySelector('.search-btn');
  const searchOverlay = document.getElementById('searchOverlay');
  const searchClose = document.getElementById('searchClose');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');

  let searchTimeout;

  searchBtn?.addEventListener('click', () => {
    searchOverlay.classList.add('active');
    searchInput.focus();
  });

  function closeSearch() {
    searchOverlay.classList.remove('active');
    searchInput.value = '';
    searchResults.innerHTML = '';
  }

  searchClose?.addEventListener('click', closeSearch);

  searchOverlay?.addEventListener('click', (e) => {
    if (e.target === searchOverlay) closeSearch();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSearch();
      closeMovieModal();
      closePlayer();
    }
  });

  searchInput?.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    const query = searchInput.value.trim();

    if (query.length < 2) {
      searchResults.innerHTML = '';
      return;
    }

    searchTimeout = setTimeout(async () => {
      searchResults.innerHTML = '<p style="padding: 1rem; color: #b3b3b3;">Searching...</p>';
      const movies = await searchMovies(query);
      const series = await searchMovies(query, 'series');
      const all = [...movies, ...series].slice(0, 12);

      if (all.length === 0) {
        searchResults.innerHTML = '<p style="padding: 1rem; color: #b3b3b3;">No results found</p>';
        return;
      }

      searchResults.innerHTML = all.map(m => `
        <div class="search-result-card" data-id="${m.imdbID}">
          ${m.Poster && m.Poster !== 'N/A' 
            ? `<img src="${m.Poster}" alt="${m.Title}">` 
            : `<div class="placeholder">${m.Title}</div>`
          }
          <p>${m.Title} (${m.Year})</p>
        </div>
      `).join('');

      searchResults.querySelectorAll('.search-result-card').forEach(card => {
        card.addEventListener('click', async () => {
          const details = await getMovieDetails(card.dataset.id);
          updateHero(details);
          closeSearch();
          openPlayer(details);
        });
      });
    }, 300);
  });
}

// Header scroll effect
function initHeaderScroll() {
  const header = document.querySelector('.header');
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 100);
  });
}

// Nav links
function initNavLinks() {
  const scrollToTop = (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  document.getElementById('logoLink')?.addEventListener('click', scrollToTop);
  document.querySelector('.nav-link.active')?.addEventListener('click', scrollToTop);
  document.querySelectorAll('.nav-link:not(.active)').forEach((link) => {
    link.addEventListener('click', (e) => e.preventDefault());
  });
}

// Modal and player close handlers
function initModal() {
  document.getElementById('modalClose')?.addEventListener('click', closeMovieModal);
  document.getElementById('movieModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'movieModal') closeMovieModal();
  });

  document.getElementById('playerClose')?.addEventListener('click', closePlayer);
  document.getElementById('playerOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'playerOverlay') closePlayer();
  });
  document.querySelector('.player-container')?.addEventListener('click', (e) => e.stopPropagation());

  document.getElementById('modalPlayTrailer')?.addEventListener('click', async () => {
    const movieId = document.getElementById('movieModal')?.dataset?.movieId;
    if (!movieId) return;
    const details = await getMovieDetails(movieId);
    closeMovieModal();
    openPlayer(details);
  });
}

// Initialize everything
async function init() {
  initHeaderScroll();
  initSearch();
  initModal();
  initNavLinks();

  await initHero();

  await Promise.all([
    populateRow('trending', CATEGORIES.trending),
    populateRow('action', CATEGORIES.action),
    populateRow('comedy', CATEGORIES.comedy),
    populateRow('scifi', CATEGORIES.scifi),
    populateRow('thriller', CATEGORIES.thriller),
  ]);
}

init();
