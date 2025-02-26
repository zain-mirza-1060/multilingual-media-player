window.playPauseButton = document.querySelector('.play-pause-button');
const fullscreenButton = document.querySelector('.fullscreen-button');
const videoContainer = document.querySelector('.video-container');
const video = document.querySelector('video');
const muteButton = document.querySelector('.volume-button');
const volumeSlider = document.querySelector('.volume-slider');
const currentTimeElement = document.querySelector('.current-time');
const totalTimeElement = document.querySelector('.total-time');
const timelineContainer = document.querySelector('.timeline-container');
const loading = document.getElementById('cool_loading_spinner');
const thumbnail = document.getElementById('lingopal-video-thumbnail');
var api_link;

window.addEventListener('load', function () {
  api_link = document
    .querySelector('.lingopal-player')
    .getAttribute('data-endpoint');
  loadVideoLanguages();

  const autoplay = document
    .querySelector('.lingopal-player')
    .hasAttribute('autoplay');

  if (!autoplay && thumbnail) {
    thumbnail.addEventListener('click', togglePlay);
  } else {
    thumbnail.style.display = 'none';
  }
});

let played = false;

function togglePlay() {
  if (thumbnail) {
    thumbnail.style.display = 'none';
  }

  try {
    if (!played) {
      played = true;
      fetch(`${api_link}/v1/session/${session}?type=player&value=played`, {
        method: 'put',
      });
    }
  } catch (error) {
    console.error('An error occurred:', error.message);
  }

  video.paused ? video.play() : video.pause();
}

window.addEventListener('message', (event) => {
  if (event.data === 'pause') {
    video.pause();
  }
});

if (thumbnail) {
  thumbnail.addEventListener('click', togglePlay);
}

playPauseButton.addEventListener('click', togglePlay);
video.addEventListener('click', togglePlay);

video.addEventListener('play', () => {
  videoContainer.classList.remove('paused');
});

video.addEventListener('playing', () => {
  loading.style.display = 'none';
});

video.addEventListener('waiting', () => {
  loading.style.display = 'flex';
});

video.addEventListener('pause', () => {
  videoContainer.classList.add('paused');
});

// View mode
fullscreenButton.addEventListener('click', toggleFullscreenMode);

document.addEventListener('fullscreenchange', () => {
  videoContainer.classList.toggle('full-screen', document.fullscreenElement);
});

function toggleFullscreenMode() {
  if (document.fullscreenElement == null) {
    if (videoContainer.requestFullScreen) {
      videoContainer.requestFullScreen();
    } else if (videoContainer.webkitRequestFullScreen) {
      videoContainer.webkitRequestFullScreen();
    } else if (videoContainer.mozRequestFullScreen) {
      videoContainer.mozRequestFullScreen();
    } else if (videoContainer.msRequestFullscreen) {
      videoContainer.msRequestFullscreen();
    } else if (videoContainer.webkitEnterFullscreen) {
      videoContainer.webkitEnterFullscreen(); //for iphone this code worked
    }
  } else {
    document.exitFullscreen();
  }
}
// Volume Controls
muteButton.addEventListener('click', toggleMute);

volumeSlider.addEventListener('input', (e) => {
  video.volume = e.target.value;
  video.muted = e.target.value === 0;
});

function toggleMute() {
  video.muted = !video.muted;
}

video.addEventListener('volumechange', () => {
  volumeSlider.value = video.volume;
  let volumeLevel;
  if (video.muted || video.volume === 0) {
    volumeSlider.value = 0;
    volumeLevel = 'muted';
  } else if (video.volume >= 0.5) {
    volumeLevel = 'high';
  } else {
    volumeLevel = 'low';
  }

  videoContainer.dataset.volumeLevel = volumeLevel;
});

// Keyboard Controls
document.addEventListener('keydown', (keystroke) => {
  switch (keystroke.key.toLocaleLowerCase()) {
    case ' ':
    case 'k':
      togglePlay();
      break;
    case 'f':
      toggleFullscreenMode();
      break;
    case 'm':
      toggleMute();
      break;
    case 'arrowleft':
    case 'j':
      skip(-5);
      break;
    case 'arrowright':
    case 'l':
      skip(5);
      break;
  }
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

// Duration
video.addEventListener('loadeddata', () => {
  totalTimeElement.textContent = formatDuration(video.duration);
});

var range = document.getElementById('lingopal-volume-slider');
range.addEventListener('input', function () {
  var value = ((range.value - range.min) / (range.max - range.min)) * 100;
  range.style.background =
    'linear-gradient(to right, #561ee3 0%, #561ee3 ' +
    value +
    '%, #cfbdfd ' +
    value +
    '%, #cfbdfd 100%)';
});
