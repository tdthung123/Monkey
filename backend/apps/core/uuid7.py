"""UUID version 7 (RFC 9562): time-ordered, random, safe to expose in URLs.

Python 3.14 adds `uuid.uuid7`; this module keeps the project on Python 3.13.
"""

import os
import time
import uuid


def uuid7() -> uuid.UUID:
    unix_ts_ms = time.time_ns() // 1_000_000
    rand = int.from_bytes(os.urandom(10), "big")  # 80 random bits
    rand_a = rand >> 68 & 0x0FFF  # 12 bits
    rand_b = rand & 0x3FFF_FFFF_FFFF_FFFF  # 62 bits
    value = (unix_ts_ms & 0xFFFF_FFFF_FFFF) << 80
    value |= 0x7 << 76  # version
    value |= rand_a << 64
    value |= 0b10 << 62  # RFC 4122/9562 variant
    value |= rand_b
    return uuid.UUID(int=value)
