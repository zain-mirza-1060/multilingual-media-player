# Lingopal Player

> A Flask-served multilingual video, audio and HLS player with dubbed-language switching and S3-backed captions.

![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-Jinja2-000000?logo=flask&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
![hls.js](https://img.shields.io/badge/hls.js-HLS-1F6FEB)
![AWS S3](https://img.shields.io/badge/AWS-S3-569A31?logo=amazons3&logoColor=white)
![Elastic Beanstalk](https://img.shields.io/badge/AWS-Elastic%20Beanstalk-FF9900?logo=awselasticbeanstalk&logoColor=white)

## Overview

Lingopal Player is a compact Flask service that renders embeddable players for AI-dubbed media. Given a media ID, it creates a playback session with the Lingopal backend API, loads the media's metadata and available languages, and returns a fully branded player page ready to drop into an iframe.

Captions are pulled from S3 per language, normalized from SRT-style timestamps to WebVTT, and inlined into the page as data-URI text tracks. The front end is hand-written vanilla JavaScript and CSS, with a custom language menu, speed control, captions toggle and playback analytics. Raw HLS streams are supported as well.

## Features

**Players**
- **Video player:** a branded player for any media ID, with `autoplay` and `loop` query options.
- **Audio mode:** `type=audio` serves a dedicated audio player template for the source audio file.
- **HLS streaming:** pass an `.m3u8` URL and the player uses hls.js, with native playback fallback on Safari.

**Language and captions**
- **Language switching:** fetches the available dubbed languages from the API and lets viewers switch between them. A snackbar tells them when a language isn't ready yet.
- **S3-backed captions:** loads VTT captions from S3 per language, normalizes SRT timestamps to WebVTT and embeds them as tracks. It picks a default from the browser's preferred language.

**Controls and experience**
- **Custom controls:** play/pause, volume, fullscreen, captions toggle and playback-speed menus, with a custom SVG icon set.
- **Per-media branding:** swaps the platform logo for specific media.
- **Error handling:** invalid or missing media renders a clean blank error page.

**Analytics and operations**
- **Playback analytics (initial support):** tracks device type plus quartile and completion progress, tied to a backend session.
- **Health check:** a `/health` endpoint and an Elastic Beanstalk health check config.

## Architecture

A server-rendered Flask monolith with external dependencies. A single route handles the player request, coordinating the Lingopal API and S3, then hands the rendered Jinja template to the browser. Media streams straight from the assets host.

```mermaid
flowchart LR
    subgraph sg1["Client"]
        n_browser["Browser player (JS/CSS)"]
    end
    subgraph sg2["Backend"]
        n_flask["Flask app (application.py)"]
    end
    subgraph sg3["Data"]
        n_s3[("S3 captions bucket")]
    end
    subgraph sg5["External services"]
        n_lingopal_api{{"Lingopal backend API"}}
        n_assets{{"Assets API/CDN"}}
        n_hls{{"HLS stream source"}}
    end
    n_browser -->|GET /?id=...&type=...| n_flask
    n_flask -->|create session, fetch metadata a| n_lingopal_api
    n_flask -->|read VTT captions| n_s3
    n_flask -->|rendered Jinja template with inl| n_browser
    n_browser -->|stream video/audio| n_assets
    n_browser -->|language list and analytics| n_lingopal_api
    n_browser -->|hls.js stream playback| n_hls
```

**How it works**
1. The browser requests `/?id=<media_id>` (optionally `&type=audio`), or `/?hls=<m3u8 url>`.
2. For a media ID, Flask creates a session on the Lingopal API and fetches the metadata and languages.
3. Flask reads the VTT captions from S3 with boto3, normalizes them to WebVTT and inlines them in the template.
4. The rendered page returns to the browser, which streams video or audio directly from the assets host.
5. The browser calls the API for language lists and analytics. HLS URLs skip the backend and render an hls.js player.

## Tech Stack

| Layer | Technology |
|---|---|
| Language | Python, JavaScript |
| Web framework | Flask, Jinja2 |
| Cloud SDK / storage | boto3, AWS S3 |
| HTTP client | requests |
| Configuration | python-dotenv |
| Front end | Vanilla JS, HTML/CSS, hls.js |
| Deployment | AWS Elastic Beanstalk |

## Project Structure

```
.
├── application.py          # Flask app: routes, session, captions, health
├── requirements.txt
├── .env.example
├── .ebextensions/
│   └── healthcheck.config  # Elastic Beanstalk health check
├── templates/
│   ├── video_player.html
│   ├── audio_player.html
│   ├── hls_player.html
│   └── blank_page.html
└── static/
    ├── scripts/            # videoPlayer.js, shared.js
    ├── css/                # videoPlayer.css, hls-player.css, shared.css
    └── assets/img/         # icons and logos
```

## Getting Started

### Prerequisites
- Python 3
- Access to a Lingopal API, an assets URL and an S3 bucket containing captions

### Installation

```bash
git clone https://github.com/zain-mirza-1060/multilingual-media-player.git
cd multilingual-media-player
pip3 install -r requirements.txt
```

### Environment Variables

Copy `.env.example` to `.env` and fill in the values.

| Variable | Description | Required |
|---|---|---|
| `LINGOPAL_API` | Base URL of the Lingopal backend API | Yes |
| `ASSETS_API_URL` | Base URL for media assets | Yes |
| `S3_BUCKET` | S3 bucket holding captions | Yes |
| `S3_KEY` | AWS access key ID | No |
| `S3_SECRET` | AWS secret access key | No |
| `FLASK_DEBUG` | Enables debug mode | No |

### Running locally

```bash
cp .env.example .env
flask --app application run
```

### Running tests

No tests are included yet.

### Deployment

The entry point is the `application` object in `application.py`, as Elastic Beanstalk expects. The repo includes `.ebextensions/healthcheck.config`, and the app exposes `/health`.

## Usage

```text
# Video player
/?id=<media_id>

# Video player with autoplay and loop (see application.py for exact parameter handling)
/?id=<media_id>&autoplay=true&loop=true

# Audio player
/?id=<media_id>&type=audio

# HLS stream
/?hls=https://example.com/stream/playlist.m3u8

# Health check
/health
```

Embed it in a page:

```html
<iframe src="http://localhost:5000/?id=<media_id>" allowfullscreen></iframe>
```

## License

Released under the MIT License, see [LICENSE](LICENSE).
