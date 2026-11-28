import time
from threading import Lock


class Limiter:
    def __init__(self, limit, seconds, capacity=4096):
        self.limit = limit
        self.seconds = seconds
        self.capacity = capacity
        self.buckets = {}
        self.lock = Lock()

    def allow(self, key):
        window = int(time.monotonic() // self.seconds)
        with self.lock:
            if len(self.buckets) >= self.capacity and key not in self.buckets:
                self.buckets = {k: value for k, value in self.buckets.items() if value[0] == window}
                if len(self.buckets) >= self.capacity:
                    return False
            seen, count = self.buckets.get(key, (window, 0))
            if seen == window and count >= self.limit:
                return False
            self.buckets[key] = (window, count + 1 if seen == window else 1)
            return True
