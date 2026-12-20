import json
import os
from typing import BinaryIO, Protocol
from urllib.parse import quote, unquote, urlsplit
from uuid import uuid4

from botocore.exceptions import ClientError


class MediaStorage(Protocol):
    def initialize(self) -> None: ...
    def save(self, event_id: int, filename: str, stream: BinaryIO) -> str: ...
    def delete(self, url: str, event_id: int) -> None: ...


class S3MediaStorage:
    def __init__(self, client):
        self.client = client
        self.bucket = os.getenv("MINIO_BUCKET", "voyage-media")
        base = os.getenv("MEDIA_PUBLIC_URL", "http://localhost:9999").rstrip("/")
        self.prefix = f"{base}/{self.bucket}/"

    def initialize(self):
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except ClientError as exc:
            if exc.response["Error"]["Code"] not in ("404", "NoSuchBucket", "NotFound"):
                raise
            self.client.create_bucket(Bucket=self.bucket)
        policy = {
            "Version": "2012-10-17",
            "Statement": [{
                "Sid": "PublicRead", "Effect": "Allow", "Principal": "*",
                "Action": ["s3:GetObject"], "Resource": [f"arn:aws:s3:::{self.bucket}/*"]
            }]
        }
        self.client.put_bucket_policy(Bucket=self.bucket, Policy=json.dumps(policy))

    def save(self, event_id, filename, stream):
        name = filename.replace(chr(92), "/").split("/")[-1]
        key = f"events/{event_id}/{uuid4().hex}-{name}"
        self.client.upload_fileobj(stream, self.bucket, key)
        return self.prefix + quote(key)

    def delete(self, url, event_id):
        # Imported links can refer to third-party media. Only manage our own keys.
        if not url.startswith(self.prefix):
            return
        key = unquote(urlsplit(url[len(self.prefix):]).path)
        if key.startswith(f"events/{event_id}/") and ".." not in key.split("/"):
            self.client.delete_object(Bucket=self.bucket, Key=key)
