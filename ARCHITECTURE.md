# DropLAN architecture

Fastify serves the UI and API from one origin. A random invitation token travels in the URL fragment and is sent as a bearer header for room requests. A UUID selects each file on disk. The client polls for changes every 2.5 seconds. XMLHttpRequest reports upload progress. Downloads use browser-managed attachment responses. The server reserves content length before starting a stream and releases the reservation if streaming fails.

## How do simultaneous uploads avoid exceeding the quota?

The check and reservation happen in the same synchronous turn before the first await. A single Node process owns the room. A multi-process version would require shared transactional accounting.

## Verification exercise

Start a room, open it from two browsers and transfer a large file. Cancel a second upload and verify that space is reclaimed. Compare the original and downloaded file hashes.
