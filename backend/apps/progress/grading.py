"""Server-side grading of submitted answers (doc 10, note #38).

The client receives answer keys for instant feedback, so the numbers it reports are
never trusted: every item is graded again here against the configuration in the DB.

Answer format per interaction type:
- choose_correct, listen_choose: list of option ids, e.g. ["a"]
- counting: list with one integer, e.g. [3]
- drag_match: {"<left pair id>": "<right pair id>", ...}
- sorting: {"<item id>": "<group id>", ...}
- memory_flip: list of matched pair ids
- spot_difference: list of found difference ids
- jigsaw: {"completed": true}
"""

from apps.learning.models import InteractionType


class AnswerFormatError(ValueError):
    pass


def _ids(answer) -> list[str]:
    if not isinstance(answer, list) or not all(isinstance(a, str) for a in answer):
        raise AnswerFormatError("Đáp án phải là danh sách mã.")
    if len(answer) > 50:
        raise AnswerFormatError("Đáp án quá dài.")
    return answer


def _mapping(answer) -> dict[str, str]:
    if not isinstance(answer, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in answer.items()
    ):
        raise AnswerFormatError("Đáp án phải là object {mã: mã}.")
    if len(answer) > 50:
        raise AnswerFormatError("Đáp án quá dài.")
    return answer


def grade(interaction_type: str, config: dict, answer) -> bool:
    """True when `answer` fully solves the activity described by `config`."""
    if interaction_type in (InteractionType.CHOOSE_CORRECT, InteractionType.LISTEN_CHOOSE):
        return set(_ids(answer)) == set(config["correct"]) and len(set(answer)) == len(answer)
    if interaction_type == InteractionType.COUNTING:
        if (
            not isinstance(answer, list)
            or len(answer) != 1
            or not isinstance(answer[0], int)
            or isinstance(answer[0], bool)
        ):
            raise AnswerFormatError("Đáp án đếm phải là [số].")
        return answer[0] == config["count"]
    if interaction_type == InteractionType.DRAG_MATCH:
        expected = {p["id"]: p["id"] for p in config["pairs"]}
        return _mapping(answer) == expected
    if interaction_type == InteractionType.SORTING:
        expected = {i["id"]: i["group"] for i in config["items"]}
        return _mapping(answer) == expected
    if interaction_type == InteractionType.MEMORY_FLIP:
        found = _ids(answer)
        return len(set(found)) == len(found) and set(found) == {p["id"] for p in config["pairs"]}
    if interaction_type == InteractionType.SPOT_DIFFERENCE:
        found = _ids(answer)
        expected = {d["id"] for d in config["differences"]}
        return len(set(found)) == len(found) and set(found) == expected
    if interaction_type == InteractionType.JIGSAW:
        if not isinstance(answer, dict) or set(answer) != {"completed"}:
            raise AnswerFormatError('Đáp án ghép hình phải là {"completed": true|false}.')
        if not isinstance(answer["completed"], bool):
            raise AnswerFormatError('"completed" phải là true hoặc false.')
        return answer["completed"]
    raise AnswerFormatError("Kiểu tương tác không hỗ trợ.")
