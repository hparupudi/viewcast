"""YouTube Data API v3 lookup: channel name in, full metadata out."""

from datetime import datetime, timezone

import httpx

from ..config import get_settings
from ..schemas import ChannelInfo

# YouTube reports country as an ISO 3166-1 alpha-2 code. Only the common ones
# are spelled out; anything else falls through as the raw code.
COUNTRY_NAMES = {
    "US": "United States", "GB": "United Kingdom", "IN": "India",
    "CA": "Canada", "AU": "Australia", "DE": "Germany", "FR": "France",
    "JP": "Japan", "KR": "South Korea", "BR": "Brazil", "MX": "Mexico",
    "ES": "Spain", "IT": "Italy", "NL": "Netherlands", "SE": "Sweden",
    "NO": "Norway", "PL": "Poland", "RU": "Russia", "CN": "China",
    "ID": "Indonesia", "PH": "Philippines", "NG": "Nigeria", "ZA": "South Africa",
    "AR": "Argentina", "TR": "Turkey", "SA": "Saudi Arabia", "AE": "UAE",
    "SG": "Singapore", "IE": "Ireland", "NZ": "New Zealand", "PK": "Pakistan",
    "BD": "Bangladesh", "VN": "Vietnam", "TH": "Thailand", "EG": "Egypt",
}

# There is no "category" field on a channel resource. topicDetails gives
# Wikipedia topic URLs instead, so the category is derived from those.
TOPIC_TO_CATEGORY = {
    "Video_game_culture": "Gaming", "Action_game": "Gaming",
    "Role-playing_video_game": "Gaming", "Strategy_video_game": "Gaming",
    "Sports_game": "Gaming", "Casual_game": "Gaming", "Puzzle_video_game": "Gaming",
    "Simulation_video_game": "Gaming", "Music_of_Asia": "Music",
    "Music": "Music", "Pop_music": "Music", "Rock_music": "Music",
    "Hip_hop_music": "Music", "Electronic_music": "Music",
    "Independent_music": "Music", "Jazz": "Music", "Classical_music": "Music",
    "Country_music": "Music", "Soul_music": "Music", "Rhythm_and_blues": "Music",
    "Reggae": "Music", "Christian_music": "Music",
    "Knowledge": "Education", "Technology": "Tech Reviews",
    "Lifestyle_(sociology)": "Vlogs", "Food": "Cooking",
    "Health": "Lifestyle", "Fitness": "Lifestyle", "Fashion": "Lifestyle",
    "Beauty": "Lifestyle", "Hobby": "Entertainment", "Pet": "Entertainment",
    "Physical_attractiveness": "Lifestyle", "Tourism": "Travel",
    "Vehicle": "Autos", "Business": "Finance", "Finance": "Finance",
    "Society": "News & Politics", "Politics": "News & Politics",
    "Military": "News & Politics", "Religion": "Society",
    "Film": "Film & Animation", "Television_program": "Entertainment",
    "Entertainment": "Entertainment", "Performing_arts": "Entertainment",
    "Humour": "Comedy", "Sport": "Sports", "Association_football": "Sports",
    "Basketball": "Sports", "American_football": "Sports", "Cricket": "Sports",
}


class YouTubeError(Exception):
    """Raised with a code the route maps straight onto an HTTP response."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


async def fetch_channel(query: str) -> ChannelInfo:
    """Search for `query`, then pull the full record for the best match.

    Two calls are needed: search.list gives the channel id, and channels.list
    gives statistics, branding and topicDetails, which search results omit.
    """
    settings = get_settings()

    if not settings.youtube_api_key:
        raise YouTubeError(
            "youtube_not_configured",
            "The server has no YouTube API key configured. "
            "Set YOUTUBE_API_KEY in backend/.env and restart.",
        )

    timeout = httpx.Timeout(settings.youtube_timeout_seconds)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            channel_id = await _search_channel_id(client, query, settings)
            payload = await _get_channel_resource(client, channel_id, settings)

    except (httpx.TimeoutException, httpx.ConnectTimeout, httpx.ReadTimeout) as exc:
        raise YouTubeError(
            "youtube_timeout",
            "YouTube did not respond in time. Check your connection and try again.",
        ) from exc

    except httpx.HTTPError as exc:
        raise YouTubeError(
            "youtube_unavailable",
            "Could not reach the YouTube API. Try again in a moment.",
        ) from exc

    return _to_channel_info(payload)


async def _search_channel_id(
    client: httpx.AsyncClient, query: str, settings
) -> str:
    response = await client.get(
        f"{settings.youtube_api_base}/search",
        params={
            "part": "snippet",
            "type": "channel",
            "q": query,
            "maxResults": 1,
            "key": settings.youtube_api_key,
        },
    )
    _raise_for_api_error(response)

    items = response.json().get("items", [])
    if not items:
        raise YouTubeError(
            "channel_not_found",
            f"No YouTube channel matched “{query}”. Check the spelling and try again.",
        )

    snippet_id = items[0].get("id", {})
    channel_id = snippet_id.get("channelId") or items[0].get("snippet", {}).get("channelId")
    if not channel_id:
        raise YouTubeError(
            "channel_not_found",
            f"No YouTube channel matched “{query}”. Check the spelling and try again.",
        )
    return channel_id


async def _get_channel_resource(
    client: httpx.AsyncClient, channel_id: str, settings
) -> dict:
    response = await client.get(
        f"{settings.youtube_api_base}/channels",
        params={
            "part": "snippet,statistics,topicDetails,brandingSettings",
            "id": channel_id,
            "key": settings.youtube_api_key,
        },
    )
    _raise_for_api_error(response)

    items = response.json().get("items", [])
    if not items:
        raise YouTubeError(
            "channel_not_found",
            "That channel id no longer resolves on YouTube.",
        )
    return items[0]


def _raise_for_api_error(response: httpx.Response) -> None:
    if response.status_code == 200:
        return

    detail = ""
    try:
        detail = response.json().get("error", {}).get("message", "")
    except ValueError:
        pass

    if response.status_code == 403:
        raise YouTubeError(
            "youtube_unavailable",
            f"YouTube rejected the request (quota or key problem). {detail}".strip(),
        )
    raise YouTubeError(
        "youtube_unavailable",
        f"YouTube returned {response.status_code}. {detail}".strip(),
    )


def _to_channel_info(payload: dict) -> ChannelInfo:
    snippet = payload.get("snippet", {})
    stats = payload.get("statistics", {})
    branding = payload.get("brandingSettings", {}).get("channel", {})
    thumbnails = snippet.get("thumbnails", {})

    avatar = (
        thumbnails.get("high")
        or thumbnails.get("medium")
        or thumbnails.get("default")
        or {}
    ).get("url")

    name = snippet.get("title", "Unknown channel")
    published_at = snippet.get("publishedAt")

    country_code = snippet.get("country") or branding.get("country") or ""
    location = COUNTRY_NAMES.get(country_code, country_code or "Unknown")

    return ChannelInfo(
        channel_id=payload.get("id", ""),
        name=name,
        avatar_url=avatar,
        avatar_initial=(name.strip()[:1] or "?").upper(),
        description=snippet.get("description", "") or branding.get("description", ""),
        subscriber_count=_as_int(stats.get("subscriberCount")),
        total_view_count=_as_int(stats.get("viewCount")),
        video_count=_as_int(stats.get("videoCount")),
        location=location,
        category=_derive_category(payload.get("topicDetails", {})),
        published_at=published_at,
        channel_age_years=_years_since(published_at),
        subscriber_count_hidden=stats.get("hiddenSubscriberCount", False),
    )


def _derive_category(topic_details: dict) -> str:
    for url in topic_details.get("topicCategories", []) or []:
        slug = url.rsplit("/", 1)[-1]
        if slug in TOPIC_TO_CATEGORY:
            return TOPIC_TO_CATEGORY[slug]
    return "Unknown"


def _as_int(value) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def _years_since(iso_timestamp: str | None) -> float:
    if not iso_timestamp:
        return 0.0
    try:
        created = datetime.fromisoformat(iso_timestamp.replace("Z", "+00:00"))
    except ValueError:
        return 0.0
    delta = datetime.now(timezone.utc) - created
    return round(delta.days / 365.25, 3)
