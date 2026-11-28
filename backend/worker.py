import logging
import time

from backend.main import initialize
from backend.workflows import work_once


def run():
    initialize()
    while True:
        try:
            if not work_once():
                time.sleep(1)
        except Exception:
            logging.exception("Batch worker failed")
            time.sleep(5)


if __name__ == "__main__":
    run()
