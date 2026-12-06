import os
import sys
from pathlib import Path

# Use an isolated in-memory SQLite database during pytest runs
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
