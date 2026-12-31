"""Audit and convert non-WebP or oversized Supabase Storage product images to optimized WebP.

Usage:
  # Audit + measure projected savings without modifying Supabase (uses SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY):
  python scripts/optimize-supabase-images.py --dry-run

  # Convert, upload optimized WebP, update product_media, and remove old JPG/PNG objects:
  python scripts/optimize-supabase-images.py --apply
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import io
import json
import os
from pathlib import Path, PurePosixPath
import sys
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageOps


APP_ROOT = Path(__file__).resolve().parents[1]
MAX_DIMENSION = 1400
WEBP_QUALITY = 82
OVERSIZED_WEBP_BYTES = 150 * 1024
CACHE_CONTROL_SECONDS = "31536000"


def load_env_defaults() -> None:
    for env_path in (APP_ROOT / ".env.local", APP_ROOT.parent / "my-app" / ".env.local"):
        if not env_path.is_file():
            continue
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and value and key not in os.environ:
                os.environ[key] = value


def rest_request(
    base_url: str,
    api_key: str,
    path: str,
    *,
    method: str = "GET",
    payload: object | None = None,
    extra_headers: dict[str, str] | None = None,
) -> tuple[int, bytes]:
    url = f"{base_url.rstrip('/')}{path}"
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {api_key}",
    }
    data = None
    if payload is not None:
        if isinstance(payload, (bytes, bytearray)):
            data = bytes(payload)
        else:
            data = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.status, resp.read()


def fetch_all_image_rows(base_url: str, api_key: str) -> list[dict]:
    rows: list[dict] = []
    offset = 0
    page_size = 500
    while True:
        query = urllib.parse.urlencode(
            {
                "select": "id,product_id,storage_bucket,storage_path,mime_type,width,height,is_published",
                "media_type": "eq.image",
                "storage_bucket": "eq.product-media",
                "order": "id.asc",
                "limit": str(page_size),
                "offset": str(offset),
            }
        )
        _, body = rest_request(base_url, api_key, f"/rest/v1/product_media?{query}")
        batch = json.loads(body.decode("utf-8"))
        if not batch:
            break
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size
    return rows


def download_public_object(base_url: str, bucket: str, storage_path: str) -> bytes:
    encoded = urllib.parse.quote(storage_path, safe="/")
    url = f"{base_url.rstrip('/')}/storage/v1/object/public/{bucket}/{encoded}"
    req = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def convert_to_webp(raw_bytes: bytes) -> tuple[bytes, int, int]:
    with Image.open(io.BytesIO(raw_bytes)) as opened:
        image = ImageOps.exif_transpose(opened)
        has_alpha = image.mode in ("RGBA", "LA") or (
            image.mode == "P" and "transparency" in image.info
        )
        target_mode = "RGBA" if has_alpha else "RGB"
        if image.mode != target_mode:
            image = image.convert(target_mode)
        width, height = image.size
        scale = min(1.0, MAX_DIMENSION / max(width, height))
        if scale < 1.0:
            width = max(1, round(width * scale))
            height = max(1, round(height * scale))
            image = image.resize((width, height), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        image.save(buf, format="WEBP", quality=WEBP_QUALITY, method=6)
        out_bytes = buf.getvalue()

    with Image.open(io.BytesIO(out_bytes)) as check:
        check.verify()
    return out_bytes, width, height


def target_webp_path(storage_path: str) -> str:
    p = PurePosixPath(storage_path)
    if p.suffix.lower() == ".webp":
        return storage_path
    return str(p.with_suffix(".webp"))


def process_group(
    group_rows: list[dict],
    *,
    base_url: str,
    api_key: str,
    apply_changes: bool,
) -> dict:
    rep = group_rows[0]
    old_path = rep["storage_path"]
    if not old_path:
        return {"status": "skipped", "reason": "missing_path", "row_count": len(group_rows)}

    raw_bytes = download_public_object(base_url, rep["storage_bucket"], old_path)
    orig_size = len(raw_bytes)
    is_webp = all(
        r.get("mime_type") == "image/webp" for r in group_rows
    ) and old_path.lower().endswith(".webp")
    max_dim = max(int(rep.get("width") or 0), int(rep.get("height") or 0))

    if is_webp and orig_size <= OVERSIZED_WEBP_BYTES and 0 < max_dim <= MAX_DIMENSION:
        return {
            "status": "already_optimal",
            "orig_bytes": orig_size,
            "new_bytes": orig_size,
            "row_count": len(group_rows),
        }

    webp_bytes, new_w, new_h = convert_to_webp(raw_bytes)
    new_size = len(webp_bytes)
    new_path = target_webp_path(old_path)

    if is_webp and new_size >= orig_size and max_dim <= MAX_DIMENSION:
        return {
            "status": "already_optimal",
            "orig_bytes": orig_size,
            "new_bytes": orig_size,
            "row_count": len(group_rows),
        }

    if apply_changes:
        encoded_new = urllib.parse.quote(new_path, safe="/")
        rest_request(
            base_url,
            api_key,
            f"/storage/v1/object/product-media/{encoded_new}",
            method="POST",
            payload=webp_bytes,
            extra_headers={
                "Content-Type": "image/webp",
                "x-upsert": "true",
                "cache-control": CACHE_CONTROL_SECONDS,
            },
        )
        encoded_old_query = urllib.parse.quote(old_path, safe="")
        rest_request(
            base_url,
            api_key,
            f"/rest/v1/product_media?storage_bucket=eq.product-media&storage_path=eq.{encoded_old_query}",
            method="PATCH",
            payload={
                "storage_path": new_path,
                "mime_type": "image/webp",
                "width": new_w,
                "height": new_h,
            },
            extra_headers={"Prefer": "return=minimal"},
        )
        if new_path != old_path:
            encoded_old = urllib.parse.quote(old_path, safe="/")
            try:
                rest_request(
                    base_url,
                    api_key,
                    f"/storage/v1/object/product-media/{encoded_old}",
                    method="DELETE",
                )
            except urllib.error.HTTPError:
                pass

    return {
        "status": "optimized",
        "old_mime": rep.get("mime_type"),
        "orig_bytes": orig_size,
        "new_bytes": new_size,
        "old_path": old_path,
        "new_path": new_path,
        "row_count": len(group_rows),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize Supabase product-media images to WebP.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true", help="Inspect and report projected savings only.")
    mode.add_argument("--apply", action="store_true", help="Upload WebP files and update product_media.")
    parser.add_argument("--limit", type=int, default=0, help="Process at most N unique files (0 = all).")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent workers.")
    args = parser.parse_args()

    load_env_defaults()
    base_url = os.environ.get("SUPABASE_URL", "").strip()
    secret_key = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    read_key = secret_key or os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip()

    if not base_url:
        print("Missing SUPABASE_URL in environment or .env.local", file=sys.stderr)
        return 1
    if args.apply and not secret_key:
        print("Missing SUPABASE_SECRET_KEY (required for --apply uploads/updates)", file=sys.stderr)
        return 1
    if not read_key:
        print("Missing SUPABASE_SECRET_KEY or SUPABASE_PUBLISHABLE_KEY", file=sys.stderr)
        return 1

    rows = fetch_all_image_rows(base_url, read_key)
    grouped: dict[str, list[dict]] = {}
    for row in rows:
        grouped.setdefault(row.get("storage_path") or row["id"], []).append(row)
    groups = list(grouped.values())
    candidates = groups[: args.limit] if args.limit > 0 else groups

    stats = {"already_optimal": 0, "optimized": 0, "skipped": 0, "errors": 0}
    orig_total = 0
    new_total = 0
    by_mime: dict[str, dict[str, int]] = {}

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {
            pool.submit(
                process_group,
                group,
                base_url=base_url,
                api_key=secret_key if args.apply else read_key,
                apply_changes=args.apply,
            ): group
            for group in candidates
        }
        for idx, future in enumerate(as_completed(futures), 1):
            group = futures[future]
            try:
                res = future.result()
                st = res["status"]
                stats[st] = stats.get(st, 0) + 1
                if "orig_bytes" in res:
                    orig_total += res["orig_bytes"]
                    new_total += res["new_bytes"]
                if st == "optimized":
                    mime = str(res.get("old_mime") or "unknown")
                    entry = by_mime.setdefault(mime, {"count": 0, "orig": 0, "new": 0})
                    entry["count"] += 1
                    entry["orig"] += res["orig_bytes"]
                    entry["new"] += res["new_bytes"]
            except Exception as exc:
                stats["errors"] += 1
                print(f"ERROR {group[0].get('storage_path')}: {exc}", file=sys.stderr)
            if idx % 50 == 0 or idx == len(candidates):
                print(f"Processed {idx}/{len(candidates)} unique files...")

    print(
        json.dumps(
            {
                "mode": "apply" if args.apply else "dry-run",
                "total_inspected": len(candidates),
                "stats": stats,
                "orig_mb": round(orig_total / 1048576, 2),
                "new_mb": round(new_total / 1048576, 2),
                "saved_mb": round((orig_total - new_total) / 1048576, 2),
                "optimized_by_mime": {
                    k: {
                        "count": v["count"],
                        "orig_mb": round(v["orig"] / 1048576, 2),
                        "new_mb": round(v["new"] / 1048576, 2),
                    }
                    for k, v in by_mime.items()
                },
            },
            indent=2,
        )
    )
    return 1 if stats["errors"] > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
