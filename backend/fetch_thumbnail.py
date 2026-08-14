"""Download a YouTube video's thumbnail.

    python fetch_thumbnail.py https://www.youtube.com/watch?v=3JZs0jEGGqw

Uses the Data API when YOUTUBE_API_KEY is set (gives the creator's real
uploaded thumbnail and its true dimensions), and falls back to the public
i.ytimg.com URLs otherwise — those need no key and cost no quota.

Handy for producing test thumbnails to feed the /api/predict endpoint.
"""

import os
import re
import sys
from pathlib import Path

import httpx

# Resolution order, best first. maxres and standard are absent on older or
# low-resolution uploads, so the chain matters.
DIRECT_QUALITIES = ["maxresdefault", "sddefault", "hqdefault", "mqdefault", "default"]
API_QUALITIES = ["maxres", "standard", "high", "medium", "default"]


def extract_video_id(value: str) -> str:
    """Accepts a full watch URL, a youtu.be link, a /shorts/ link, or a bare id."""
    value = value.strip()

    patterns = [
        r"(?:v=|/videos/|/embed/|/shorts/|youtu\.be/)([A-Za-z0-9_-]{11})",
        r"^([A-Za-z0-9_-]{11})$",
    ]
    for pattern in patterns:
        match = re.search(pattern, value)
        if match:
            return match.group(1)

    raise SystemExit(f"Could not find a video id in: {value}")


def from_api(video_id: str, api_key: str) -> str | None:
    """Returns the best thumbnail URL the API reports, or None."""
    response = httpx.get(
        "https://www.googleapis.com/youtube/v3/videos",
        params={"part": "snippet", "id": video_id, "key": api_key},
        timeout=10.0,
    )

    if response.status_code != 200:
        detail = response.json().get("error", {}).get("message", "")
        print(f"  API returned {response.status_code}: {detail}")
        return None

    items = response.json().get("items", [])
    if not items:
        print("  API found no video with that id (private, deleted, or wrong id).")
        return None

    snippet = items[0]["snippet"]
    print(f"  title: {snippet['title']}")
    print(f"  channel: {snippet['channelTitle']}")

    thumbnails = snippet.get("thumbnails", {})
    for quality in API_QUALITIES:
        if quality in thumbnails:
            thumb = thumbnails[quality]
            print(f"  best available: {quality} ({thumb.get('width')}x{thumb.get('height')})")
            return thumb["url"]
    return None


def from_direct(video_id: str) -> str | None:
    """Walks the public URL patterns until one actually exists."""
    for quality in DIRECT_QUALITIES:
        url = f"https://i.ytimg.com/vi/{video_id}/{quality}.jpg"
        response = httpx.head(url, timeout=10.0, follow_redirects=True)
        # YouTube serves a 120x90 grey placeholder rather than a 404 for
        # missing sizes, so a tiny response means "not really there".
        if response.status_code == 200 and int(response.headers.get("content-length", 0)) > 2000:
            print(f"  found: {quality}")
            return url
    return None


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python fetch_thumbnail.py <video url or id>")

    video_id = extract_video_id(sys.argv[1])
    print(f"video id: {video_id}")

    api_key = os.environ.get("YOUTUBE_API_KEY")
    url = None

    if api_key:
        print("trying the Data API...")
        url = from_api(video_id, api_key)
    else:
        print("YOUTUBE_API_KEY not set - using public thumbnail URLs.")

    if url is None:
        print("falling back to direct URLs...")
        url = from_direct(video_id)

    if url is None:
        raise SystemExit("No thumbnail could be retrieved for that video.")

    print(f"url: {url}")

    image = httpx.get(url, timeout=20.0, follow_redirects=True)
    image.raise_for_status()

    out = Path(f"{video_id}.jpg")
    out.write_bytes(image.content)
    print(f"saved: {out.resolve()} ({len(image.content) / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
