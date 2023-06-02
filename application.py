from flask import Flask, render_template, request, send_from_directory
import requests
import json
import os
import boto3
from botocore.exceptions import ClientError
import urllib.parse
import re

application = Flask(__name__, "/static")

LINGOPAL_API = os.environ.get("LINGOPAL_API")
DEBUG = os.environ.get("FLASK_DEBUG")
ASSET_API = os.environ.get("ASSETS_API_URL")

s3 = boto3.client(
    "s3",
    aws_access_key_id=os.getenv("S3_KEY", None),
    aws_secret_access_key=os.getenv("S3_SECRET", None),
    region_name="us-east-1",
)


@application.route("/")
def media_player():
    media_id: str = request.args.get("id")
    media_type: str = request.args.get("type")
    hls: str = request.args.get("hls")
    autoplay: str = request.args.get("autoplay")
    loop: str = request.args.get("loop")


    if hls is not None and len(hls) > 0:
        return render_template(
            "hls_player.html",
            url=hls,
        )

    if media_id is None or len(media_id) == 0:
        return render_template(
            "blank_page.html",
            errorMessage="Media Not Found",
        )

    detected_language: str = str(request.accept_languages).split(",")[0]

    media_session_id = None
    session_response = requests.post(f"{LINGOPAL_API}/v1/session/{media_id}")

    if session_response.status_code != 200:
        return render_template(
            "blank_page.html",
            errorMessage="Invalid Video ID",
        )

    media_session_id = (session_response.content).decode()

    metadataSession = requests.get(
        f"{LINGOPAL_API}/v1/videos/{media_id}/metadata",
    )
    metadataObject = json.loads(metadataSession.text)

    if metadataObject == {}:
        return render_template(
            "blank_page.html",
            errorMessage="Media Not Found",
        )

    if media_type == "audio":
        return render_template(
            "audio_player.html",
            audio=f"{ASSET_API}/source/{media_id}/audio.wav",
            audio_id=media_id,
            session=media_session_id,
            endpoint=LINGOPAL_API,
            asset=ASSET_API,
        )

    languagesResponse = requests.get(
        f"{LINGOPAL_API}/v1/videos/{media_id}/languages",
    )
    videoLanguages = json.loads(languagesResponse.text)

    logo = "/static/assets/img/lingopal-logo-white.png"
    if media_id == "918b1520-0f1a-4129-bf02-9a2fe2aec84c":
        logo = "/static/assets/img/ntt.png"

    return render_template(
        "video_player.html",
        video=f"{ASSET_API}/source/{media_id}/video.mp4",
        session=media_session_id,
        video_id=media_id,
        endpoint=LINGOPAL_API,
        asset=ASSET_API,
        video_thumbnail=metadataObject.get("thumbnail", ""),
        platform_logo=logo,
        captions_html=generate_captions_markdown(
            media_id,
            videoLanguages,
            detected_language,
        ),
        autoplay=autoplay,
        loop=loop,
    )


def is_timestamp_format(s):
    pattern = r"^\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}$"
    return bool(re.match(pattern, s))


def get_captions(video_id, language):
    # get video information from headers
    bucket_name = os.getenv("S3_BUCKET", None)

    captions = None
    # currently only MP4 files are searched for
    # have save file type to search for additional types
    object_key = f"{language}/{video_id}/{video_id}.vtt"
    # Open the video file from S3
    try:
        captions = s3.get_object(
            Bucket=bucket_name,
            Key=object_key,
        )
    except ClientError as e:
        # An exception occurred during the S3 operation
        error_code = e.response["Error"]["Code"]

        if error_code == "NoSuchKey":
            print("The object does not exist.")

    try:
        # if cannot find file play source
        if captions is None:
            object_key = f"{language}/{video_id}/captions.vtt"
            captions = s3.get_object(
                Bucket=bucket_name,
                Key=object_key,
            )
    except ClientError as e:
        # An exception occurred during the S3 operation
        error_code = e.response["Error"]["Code"]

        if error_code == "NoSuchKey":
            print("The object does not exist.")
        return ""

    def format_captions(captions):
        lines = captions.split("\n")
        formatted_captions = "WEBVTT\n\n"
        for i, line in enumerate(lines, start=1):
            if line.strip():  # Ignore empty lines
                if line.strip() == "WEBVTT":
                    formatted_captions += f"{line} \n"
                if is_timestamp_format(line):
                    formatted_captions += f"\n{line}\n".replace(",", ".")
                    continue
                if line.isdigit():
                    formatted_captions += f"\n{line}\n"
                else:
                    formatted_captions += f"{line}\n"
        formatted_captions = urllib.parse.quote(formatted_captions)
        return formatted_captions

    captions = captions["Body"].read().decode("utf-8").replace('"', " ")
    formatted_captions = format_captions(captions)
    return formatted_captions


def generate_captions_markdown(video_id, languages, detectedLanguage):
    html = ""
    html += f'<track kind="captions" src="data:text/vtt;charset=utf-8,{get_captions(video_id,detectedLanguage)} srclang="{detectedLanguage}">'
    for language in languages:
        html += f'<track kind="captions" src="data:text/vtt;charset=utf-8,{get_captions(video_id,language["locale"])}" srclang={language["locale"]} label={language["language"]}>'

    return html


@application.route('/favicon.ico')
def favicon():
    return send_from_directory('static', 'favicon.ico', mimetype='image/vnd.microsoft.icon')

@application.route('/health')
def health():
    return "OK", 200

# run the app.
if __name__ == "__main__":
    # Setting debug to True enables debug output. This line should be
    # removed before deploying a production app.
    application.debug = DEBUG
    application.run()
