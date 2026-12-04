"""Split raw emergency text into source-tagged messages."""

import re


def read_messages(raw: str) -> list[dict]:
    text = (raw or "").replace("\r\n", "\n").strip()
    if not text:
        return []

    chunks = re.split(r"\n---\s*\n", text)
    if len(chunks) == 1 and re.search(r"(?:^|\n)Message\s+\d+\s*:", text, re.I):
        chunks = re.split(r"(?=(?:^|\n)Message\s+\d+\s*:)", text, flags=re.I)

    messages = []
    for chunk in chunks:
        chunk = chunk.strip()
        if chunk.startswith("---"):
            chunk = chunk[3:].strip()
        if not chunk:
            continue
        source, channel, body = _header_and_body(chunk)
        if not body.strip():
            continue
        messages.append(
            {
                "source": source,
                "channel": channel,
                "text": body.strip(),
            }
        )

    if not messages and text:
        messages.append(
            {
                "source": "Pasted input",
                "channel": "paste",
                "text": text,
            }
        )

    for index, message in enumerate(messages, start=1):
        message["id"] = index
    return messages


def _header_and_body(chunk: str) -> tuple[str, str, str]:
    lines = chunk.split("\n")
    source = "Field report"
    channel = "message"
    body_start = 0

    first_msg = re.match(r"^(Message\s+\d+)\s*:\s*(.*)$", lines[0].strip(), re.I)
    if first_msg:
        source = first_msg.group(1).strip()
        channel = "message"
        remainder = first_msg.group(2).strip()
        rest = "\n".join(lines[1:]).strip()
        body = f"{remainder}\n{rest}".strip() if remainder and rest else (remainder or rest)
        return source, channel, body

    for i, line in enumerate(lines[:8]):
        stripped = line.strip()
        source_match = re.match(r"source\s*:\s*(.+)", stripped, re.I)
        channel_match = re.match(r"channel\s*:\s*(.+)", stripped, re.I)
        if source_match:
            source = source_match.group(1).strip()
            body_start = i + 1
            continue
        if channel_match:
            channel = channel_match.group(1).strip().lower()
            body_start = i + 1
            continue
        if stripped == "":
            continue
        break
    body = "\n".join(lines[body_start:]).strip()
    return source, channel, body
