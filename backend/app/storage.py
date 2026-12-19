import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import BinaryIO

import aiofiles

from app.config import settings

SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".pdf", ".webp", ".bmp", ".tiff", ".tif"}


class StorageError(Exception):
    pass


def _get_upload_path(filename: str) -> tuple[Path, str]:
    """uploads/YYYY/MM/<uuid>.<ext> formati'da yo'l qaytaradi."""
    now = datetime.utcnow()
    ext = Path(filename).suffix.lower() or ".bin"
    if ext not in SUPPORTED_EXTS:
        raise StorageError(f"Qo'llab-quvvatlanmaydigan format: {ext}")

    new_name = f"{uuid.uuid4().hex}{ext}"
    rel_path = Path(str(now.year)) / f"{now.month:02d}" / new_name
    abs_path = Path(settings.upload_dir) / rel_path
    abs_path.parent.mkdir(parents=True, exist_ok=True)
    return abs_path, str(rel_path)


async def save_upload(file_obj: BinaryIO, filename: str) -> tuple[str, int]:
    """
    Faylni saqlash. Qaytaradi: (relative_path, file_size_bytes).
    """
    abs_path, rel_path = _get_upload_path(filename)
    max_bytes = settings.max_file_size_mb * 1024 * 1024

    total = 0
    async with aiofiles.open(abs_path, "wb") as out:
        while True:
            chunk = file_obj.read(64 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                await out.close()
                os.unlink(abs_path)
                raise StorageError(f"Fayl juda katta ({total} > {max_bytes} bytes)")
            await out.write(chunk)

    return rel_path, total


def get_absolute_path(rel_path: str) -> Path:
    return Path(settings.upload_dir) / rel_path


def read_file_bytes(rel_path: str) -> bytes:
    path = get_absolute_path(rel_path)
    with open(path, "rb") as f:
        return f.read()


def delete_file(rel_path: str) -> bool:
    path = get_absolute_path(rel_path)
    if path.exists():
        path.unlink()
        return True
    return False


def delete_files(rel_paths: list[str]) -> int:
    """Bir nechta faylni o'chirish."""
    count = 0
    for p in rel_paths:
        try:
            if delete_file(p):
                count += 1
        except Exception:
            pass
    return count
