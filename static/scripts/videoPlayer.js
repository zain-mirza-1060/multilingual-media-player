var session;
var video_id = document
  .querySelector('.lingopal-player')
  .getAttribute('data-video-id');
let activeCaptions = false;

// video analytics
const getDeviceType = () => {
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'Tablet';
  }
  if (
    /Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(
      ua
    )
  ) {
    return 'Mobile';
  }
  return 'Desktop';
};

const videoPlayer = document.getElementsByClassName('lingopal-player')[0];
let q1 = false;
let q2 = false;
let q3 = false;
let completed = false;
let device_type = '';

window.addEventListener('load', function () {
  video_id = document
    .querySelector('.lingopal-player')
    .getAttribute('data-video-id');
});

videoPlayer.addEventListener('loadeddata', () => {
  changePlaybackSpeed(1, false);
  session = document.querySelector('.lingopal-player').id;
  video_id = document
    .querySelector('.lingopal-player')
    .getAttribute('data-video-id');
  device_type = getDeviceType();
  updateDeviceType();
  if (!activeCaptions) {
    hideAllCaptions();
  }
});

// Language Changer Popup Menu
function toggleLangPopupMenu() {
  let speedPopup = document.getElementById('lingopal-speed-menu');
  if (speedPopup.classList.contains('show')) {
    speedPopup.classList.remove('show');
  }

  let popup = document.getElementById('lingopal-lang-menu');
  popup.classList.toggle('show');
}

function togglePlaybackMenu() {
  let langPopup = document.getElementById('lingopal-lang-menu');
  if (langPopup.classList.contains('show')) {
    langPopup.classList.remove('show');
  }

  let playbackPopup = document.getElementById('lingopal-speed-menu');
  playbackPopup.classList.toggle('show');
}

const addLanguageSelection = (language) => `
  <div class="lang-popup-menu-item" onclick="changeVideoLanguage('${language['locale']}',${language['status']})">
    ${language['language']}
  </div>
`;

async function loadVideoLanguages() {
  let languageSelectionMarkup = `
    <div class="lang-popup-menu-header">
      Select Language
    </div>
    <div class="lang-popup-menu-item" onclick="changeVideoLanguage('source',1)">
      Original
    </div>
  `;
  const params = new URLSearchParams(window.location.search);

  // To get a specific parameter:
  let id = params.get('id');

  const response = await fetch(`${api_link}/v1/videos/${id}/languages`, {
    method: 'get',
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  });
  const languages = await response.json();

  languages.forEach(
    (language) => (languageSelectionMarkup += addLanguageSelection(language))
  );
  document.querySelector('#lingopal-lang-menu').innerHTML = '';
  document
    .querySelector('#lingopal-lang-menu')
    .insertAdjacentHTML('beforeend', languageSelectionMarkup);
}

function changeVideoLanguage(languageCode, languageStatus) {
  const asset_url = document.querySelector('.lingopal-player').getAttribute('data-asset');
  if (languageStatus == 0 || languageStatus == null) {
    // Get the snackbar DIV
    var x = document.getElementById('snackbar');

    // Add the "show" class to DIV
    x.className = 'show';

    // After 3 seconds, remove the show class from DIV
    setTimeout(function () {
      x.className = x.className.replace('show', '');
    }, 3000);
    return;
  }
  hideAllCaptions();
  togglePlay();
  loading.style.display = 'flex';
  time = video.currentTime;
  fetch(`${api_link}/v1/session/${video_id}`, { method: 'post' }).then(
    (response) => {
      response.json().then((data) => {
        played = false;
        q1 = false;
        q2 = false;
        q3 = false;
        completed = false;
        document.getElementById(session).id = data;
        session = data;
        updateDeviceType();
        document
          .getElementById(session)
          .setAttribute(
            'src',
            `${asset_url}/${languageCode}/${video_id}/video.mp4`
          );
        video.currentTime = time;
        if (activeCaptions) toggleCaptions();
        toggleLangPopupMenu();
        togglePlay();
      });
    }
  );
}

function updateDeviceType() {
  const api_link = document
    .querySelector('.lingopal-player')
    .getAttribute('data-endpoint');
  fetch(`${api_link}/v1/session/${session}?type=device&value=${device_type}`, {
    method: 'put',
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  });
}

video.addEventListener('timeupdate', () => {
  currentTimeElement.textContent = formatDuration(video.currentTime);
  const percent = video.currentTime / video.duration;
  timelineContainer.style.setProperty('--progress-position', percent);

  let value = '';

  if (percent >= 0.25 && !q1) {
    q1 = true;
    value = 'q1_watched';
  }
  if (percent >= 0.5 && !q2) {
    q2 = true;
    value = 'q2_watched';
  }
  if (percent >= 0.75 && !q3) {
    q3 = true;
    value = 'q3_watched';
  }
  if (percent == 1 && !completed) {
    completed = true;
    value = 'completed';
  }
  if (value === '') {
    return;
  }
  fetch(`${api_link}/v1/session/${session}?type=player&value=${value}`, {
    method: 'put',
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
  });
});

const leadingZeroFormatter = new Intl.NumberFormat(undefined, {
  minimumIntegerDigits: 2,
});
function formatDuration(time) {
  const seconds = Math.floor(time % 60);
  const minutes = Math.floor(time / 60) % 60;
  const hours = Math.floor(time / 3600);
  if (hours === 0) {
    return `${minutes}:${leadingZeroFormatter.format(seconds)}`;
  } else {
    return `${hours}:${leadingZeroFormatter.format(
      minutes
    )}:${leadingZeroFormatter.format(seconds)}`;
  }
}

function skip(duration) {
  video.currentTime += duration;
}

// Timeline
timelineContainer.addEventListener('mousemove', handleTimelineUpdate);
timelineContainer.addEventListener('mousedown', toggleScrubbing);

document.addEventListener('mouseup', (e) => {
  if (isScrubbing) toggleScrubbing(e);
});

document.addEventListener('mousemove', (e) => {
  if (isScrubbing) handleTimelineUpdate(e);
});

let isScrubbing = false;
let wasPaused;
function toggleScrubbing(e) {
  const rect = timelineContainer.getBoundingClientRect();
  const percent = Math.min(Math.max(0, e.x - rect.x), rect.width) / rect.width;
  isScrubbing = (e.buttons & 1) === 1;
  videoContainer.classList.toggle('scrubbing', isScrubbing);
  if (isScrubbing) {
    wasPaused = video.paused;
    video.pause();
    loading.style.display = 'flex';
  } else {
    video.currentTime = percent * video.duration;
    if (!wasPaused) video.play();
  }
  handleTimelineUpdate(e);
}

function handleTimelineUpdate(e) {
  const rect = timelineContainer.getBoundingClientRect();
  const percent = Math.min(Math.max(0, e.x - rect.x), rect.width) / rect.width;
  timelineContainer.style.setProperty('--preview-progress', percent);

  if (isScrubbing) {
    e.preventDefault();
    timelineContainer.style.setProperty('--progress-position', percent);
  }
}

video.textTracks[0].mode = 'hidden';
let check = false;

function hideAllCaptions() {
  const video = document.querySelector('video');
  const tracks = video.textTracks;

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    track.mode = 'hidden'; // Hide captions for other languages
  }
}

function toggleCaptions() {
  const video = document.querySelector('video');
  const captionsButton = document.querySelector('.captions-button');
  const videoSrc = video.getAttribute('src');
  const tracks = video.textTracks;
  let valid = false;

  for (let i = 1; i < tracks.length; i++) {
    const track = tracks[i];

    if (videoSrc.includes(track.language)) {
      valid = true;
    }

    if (videoSrc.includes(track.language) && track.mode != 'showing') {
      captionsButton.style.backgroundColor = '#561ee3';
      track.mode = 'showing'; // Show the selected language's captions
      activeCaptions = true;
      break;
    } else {
      track.mode = 'hidden'; // Hide captions for other languages
      captionsButton.style.backgroundColor = '#00000000';
      activeCaptions = false;
    }
  }
  if (valid) {
    return;
  }
  if (!check) {
    captionsButton.style.backgroundColor = '#561ee3';
    activeCaptions = true;
    tracks[0].mode = 'showing';
    check = true;
  } else {
    captionsButton.style.backgroundColor = '#00000000';
    activeCaptions = false;
    tracks[0].mode = 'hidden';
    check = false;
  }
}

function changePlaybackSpeed(speed, toggle = true) {
  const video = document.querySelector('video');
  video.playbackRate = speed;

  const playbackElements = [
    document.getElementById('lingopal-playback-1'),
    document.getElementById('lingopal-playback-1.5'),
    document.getElementById('lingopal-playback-2'),
  ];

  playbackElements.forEach((element) => {
    element.style.backgroundColor = '#3a3a3a';
  });

  var playbackElement = document.getElementById(`lingopal-playback-${speed}`);
  playbackElement.style.backgroundColor = '#561ee3';
  if (toggle) togglePlaybackMenu();
}
