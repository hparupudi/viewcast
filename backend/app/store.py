"""Process-local store of looked-up channels.

/api/channel writes here, /api/predict reads back out, so the model route never
has to re-hit the YouTube API for metadata the user already fetched.

This lives in memory: restarting the server empties it, and running more than
one worker gives each worker its own copy. Swap the dict for Redis or a table
if you ever run this on more than one process.
"""

import threading
import time

from .schemas import ChannelInfo, ChannelOverrides

# Entries older than this are dropped, so a long-running server does not hold
# stale subscriber counts forever.
TTL_SECONDS = 60 * 60 * 6


class ChannelStore:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._items: dict[str, tuple[float, ChannelInfo]] = {}

    def put(self, channel: ChannelInfo) -> ChannelInfo:
        with self._lock:
            self._prune_locked()
            self._items[channel.channel_id] = (time.time(), channel)
        return channel

    def get(self, channel_id: str) -> ChannelInfo | None:
        with self._lock:
            entry = self._items.get(channel_id)
            if entry is None:
                return None
            stored_at, channel = entry
            if time.time() - stored_at > TTL_SECONDS:
                del self._items[channel_id]
                return None
            return channel

    def apply_overrides(
        self, channel_id: str, overrides: ChannelOverrides
    ) -> ChannelInfo | None:
        """Merge user edits from the UI over the stored record."""
        current = self.get(channel_id)
        if current is None:
            return None
        patch = overrides.model_dump(exclude_none=True)
        if not patch:
            return current
        updated = current.model_copy(update=patch)
        return self.put(updated)

    def _prune_locked(self) -> None:
        cutoff = time.time() - TTL_SECONDS
        stale = [k for k, (ts, _) in self._items.items() if ts < cutoff]
        for key in stale:
            del self._items[key]


channel_store = ChannelStore()
