"""GET/POST /api/channel — look up a channel and cache it for the model route."""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from ..schemas import ChannelInfo
from ..services.youtube import YouTubeError, fetch_channel
from ..store import channel_store

router = APIRouter(prefix="/api", tags=["channel"])

# Every YouTubeError code maps to a status the frontend can branch on. 504 in
# particular is what tells the UI to show the "timed out" copy rather than the
# "no such channel" copy.
STATUS_BY_CODE = {
    "channel_not_found": 404,
    "youtube_timeout": 504,
    "youtube_unavailable": 502,
    "youtube_not_configured": 503,
}


class ChannelRequest(BaseModel):
    channel_name: str


@router.get("/channel", response_model=ChannelInfo)
async def get_channel(
    name: str = Query(..., min_length=1, description="Channel name to search for")
) -> ChannelInfo:
    return await _lookup(name)


@router.post("/channel", response_model=ChannelInfo)
async def post_channel(payload: ChannelRequest) -> ChannelInfo:
    return await _lookup(payload.channel_name)


@router.get("/channel/{channel_id}", response_model=ChannelInfo)
async def get_cached_channel(channel_id: str) -> ChannelInfo:
    """Read a previously looked-up channel straight from the store."""
    channel = channel_store.get(channel_id)
    if channel is None:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "channel_not_in_store",
                "message": "That channel is no longer cached. Look it up again.",
            },
        )
    return channel


async def _lookup(name: str) -> ChannelInfo:
    query = name.strip()
    if not query:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "channel_not_found",
                "message": "Enter a channel name to look up.",
            },
        )

    try:
        channel = await fetch_channel(query)
    except YouTubeError as exc:
        raise HTTPException(
            status_code=STATUS_BY_CODE.get(exc.code, 502),
            detail={"code": exc.code, "message": exc.message},
        ) from exc

    # Cached here so /api/predict can pull the metadata back out by id.
    channel_store.put(channel)
    return channel
