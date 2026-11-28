import os

from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

MAX_ASSET = 5_000_000


class StorageError(RuntimeError):
    pass


def bucket():
    return os.getenv("FORMA_S3_BUCKET", "").strip()


def client():
    import boto3
    return boto3.client(
        "s3", endpoint_url=os.getenv("FORMA_S3_ENDPOINT") or None,
        config=Config(connect_timeout=4, read_timeout=10, retries={"max_attempts": 2}),
    )


def put(key, data):
    try:
        client().put_object(Bucket=bucket(), Key=key, Body=data, ContentType="image/png")
    except (BotoCoreError, ClientError) as error:
        raise StorageError("Could not write asset") from error


def get(row):
    key = row["object_key"]
    if not key:
        return row["data"]
    if not bucket():
        raise StorageError("Storage is not configured")
    try:
        result = client().get_object(Bucket=bucket(), Key=key)
        stream = result["Body"]
        try:
            data = stream.read(MAX_ASSET + 1)
        finally:
            stream.close()
    except (BotoCoreError, ClientError) as error:
        raise StorageError("Could not read asset") from error
    if len(data) > MAX_ASSET or len(data) != row["object_bytes"]:
        raise StorageError("Asset length mismatch")
    return data
