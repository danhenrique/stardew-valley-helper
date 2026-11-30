"""Checklists of the caller (bundles, museum, recipes...). Keys always come from the caller identity."""

from typing import Annotated, Any

from fastapi import HTTPException, Path, Response
from pynamodb.exceptions import UpdateError
from stardew_valley_db.entities import PlayerProgress

from ..identity import PlayerId
from ..init import app, tracer
from ..models import PROGRESS_ITEM_PATTERN, TRACKERS, ErrorDetail, ProgressOut, Tracker

ItemId = Annotated[str, Path(pattern=PROGRESS_ITEM_PATTERN)]
FULL_RESPONSE: dict[int | str, dict[str, Any]] = {409: {"model": ErrorDetail, "description": "Tracker is full"}}


@app.get("/me/progress")
@tracer.capture_method
def get_my_progress(player: PlayerId) -> ProgressOut:
    done = {record.tracker: sorted(record.done or ()) for record in PlayerProgress.list_for_player(player)}
    return ProgressOut(**{tracker: done.get(tracker, []) for tracker in TRACKERS})


def _is_condition_failure(error: UpdateError) -> bool:
    return getattr(error, "cause_response_code", None) == "ConditionalCheckFailedException"


@app.put("/me/progress/{tracker}/{item_id}", status_code=204, responses=FULL_RESPONSE)
@tracer.capture_method
def mark_progress_done(player: PlayerId, tracker: Tracker, item_id: ItemId) -> Response:
    try:
        PlayerProgress.mark(player, tracker, item_id, done=True)
    except UpdateError as error:
        if not _is_condition_failure(error):
            raise
        raise HTTPException(status_code=409, detail="Too many items in this tracker") from None
    return Response(status_code=204)


@app.delete("/me/progress/{tracker}/{item_id}", status_code=204)
@tracer.capture_method
def unmark_progress_done(player: PlayerId, tracker: Tracker, item_id: ItemId) -> Response:
    PlayerProgress.mark(player, tracker, item_id, done=False)
    return Response(status_code=204)
