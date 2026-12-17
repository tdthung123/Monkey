"""AI Engine (doc 09, section 9.6): rule-based analysis and recommendations.

Pure Python, no Django import: every function takes plain data (see `schemas`) and
returns plain data, so the engine can be tested with fixed scenarios and moved to a
separate service later. `apps.recommendations` adapts the database to these inputs.
"""

RULES_VERSION = "rules-1"
