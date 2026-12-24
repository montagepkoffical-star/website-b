"""Verify the four local HHC archives and prepare Supabase upload files and SQL."""

from collections import Counter, defaultdict
import csv
import hashlib
import io
from pathlib import Path, PurePosixPath
import re
import uuid
import zipfile

from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
APP = Path(__file__).resolve().parents[1]
ARCHIVES = ROOT / "assets" / "More-images-videso"
UPLOAD = ARCHIVES / "supabase-upload"
MIGRATION = APP / "supabase" / "migrations" / "20261225030000_hhc_media.sql"
IMPORT = APP / "supabase" / "migrations" / "20261225010000_hhc_final_prices.sql"
MERGE_ROWS = {37: 27, 92: 62}
EXISTING_ROWS = {2, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 24,
                 26, 28, 30, 33, 34, 35, 36, 38, 39, 40, 41, 43, 44, 51}
MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
        ".webp": "image/webp", ".mp4": "video/mp4"}


def quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def read_csv(archive, path):
    with archive.open(path) as raw:
        return list(csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")))


source_sql = IMPORT.read_text(encoding="utf-8")
row_slug = {int(row): slug for row, slug in re.findall(r"^  \((\d+), '([^']+)',", source_sql, re.M)}
assert len(row_slug) == 82

zip_paths = sorted(ARCHIVES.glob("HHC_Product_Media_Part_*.zip"))
assert len(zip_paths) == 4
manifest_media = None
manifest_products = None
entries = {}
for zip_path in zip_paths:
    with zipfile.ZipFile(zip_path) as archive:
        assert archive.testzip() is None, zip_path
        media = read_csv(archive, "HHC_Product_Media/media-manifest.csv")
        products = read_csv(archive, "HHC_Product_Media/product-manifest.csv")
        if manifest_media is None:
            manifest_media, manifest_products = media, products
        else:
            assert media == manifest_media and products == manifest_products
        for info in archive.infolist():
            suffix = PurePosixPath(info.filename).suffix.lower()
            if suffix not in MIME:
                continue
            path = PurePosixPath(info.filename)
            assert not path.is_absolute() and ".." not in path.parts and path.parts[0] == "HHC_Product_Media"
            assert info.filename not in entries, info.filename
            entries[info.filename] = (zip_path, info)

assert len(manifest_media) == 467 and len(entries) == 467
assert Counter(m["type"] for m in manifest_media) == {
    "image": 429, "wishlist-image": 4, "product-video": 26, "arrival-video": 8}
assert {int(p["sheet_row"]) for p in manifest_products} == {
    *row_slug, *MERGE_ROWS}

chosen = []
seen_sha = set()
duplicates = []
for record in manifest_media:
    row = int(record["row"])
    target = MERGE_ROWS.get(row, row)
    assert target in row_slug, row
    slug = row_slug[target]
    relative = PurePosixPath(record["filename"])
    archive_name = "HHC_Product_Media/" + str(relative)
    zip_path, info = entries[archive_name]
    with zipfile.ZipFile(zip_path) as archive:
        data = archive.read(info)
    assert len(data) == int(record["bytes"]), archive_name
    assert hashlib.sha256(data).hexdigest() == record["sha256"], archive_name
    suffix = relative.suffix.lower()
    media_type = "video" if suffix == ".mp4" else "image"
    assert (record["type"] in ("product-video", "arrival-video")) == (media_type == "video")
    if media_type == "image":
        with Image.open(io.BytesIO(data)) as image:
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            width, height = image.size
        assert record["dimensions"] == f"{width}x{height}", archive_name
    else:
        assert data[4:8] == b"ftyp", archive_name
        width, height = map(int, record["dimensions"].split(","))
    assert width > 0 and height > 0
    key = (slug, record["sha256"], media_type)
    if key in seen_sha:
        duplicates.append(record)
        continue
    seen_sha.add(key)
    storage_path = f"hhc/{slug}/{relative.name}"
    target_path = UPLOAD.joinpath(*PurePosixPath(storage_path).parts)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    if target_path.exists():
        assert target_path.read_bytes() == data, target_path
    else:
        target_path.write_bytes(data)
    chosen.append({**record, "slug": slug, "storage_path": storage_path,
                   "media_type": media_type, "mime_type": MIME[suffix],
                   "width": width, "height": height})

assert len(chosen) == 458 and len(duplicates) == 9
assert Counter(x["media_type"] for x in chosen) == {"image": 424, "video": 34}
assert len({x["storage_path"] for x in chosen}) == 458
assert len({x["slug"] for x in chosen}) == 82

by_slug = defaultdict(list)
for item in chosen:
    by_slug[item["slug"]].append(item)

values = []
for slug in sorted(by_slug):
    row = next(r for r, s in row_slug.items() if s == slug)
    group = by_slug[slug]
    group.sort(key=lambda item: (item["media_type"] == "video", int(item["row"]), item["filename"]))
    for index, item in enumerate(group):
        media_id = uuid.uuid5(uuid.NAMESPACE_URL, "montagepk:hhc:media:" + item["storage_path"])
        sort_order = (100 if row in EXISTING_ROWS else 0) + index
        is_primary = item["media_type"] == "image" and index == 0 and row not in EXISTING_ROWS
        values.append("  (" + ", ".join([
            quote(media_id), quote(slug), quote(item["media_type"]),
            quote(item["storage_path"]), quote(item["mime_type"]),
            str(item["width"]), str(item["height"]), str(sort_order),
            "true" if is_primary else "false",
        ]) + ")")

MIGRATION.write_text("""-- Verified against all four HHC archives: 424 distinct images and 34 videos.
-- Rows 37 and 92 share product titles with rows 27 and 62; exact duplicate bytes excluded.
-- Media remains unpublished until its matching object is uploaded to product-media/hhc/.
begin;
create temporary table hhc_media_import (
  id uuid primary key, slug text not null, media_type text not null,
  storage_path text not null unique, mime_type text not null,
  width integer not null, height integer not null,
  sort_order integer not null, is_primary boolean not null
) on commit drop;
insert into hhc_media_import values
""" + ",\n".join(values) + ";\n\n" + """insert into public.product_media
  (id, product_id, media_type, storage_bucket, storage_path,
   alt_text, width, height, sort_order, is_primary, is_published, mime_type)
select h.id, p.id, h.media_type, 'product-media', h.storage_path,
       p.name, h.width, h.height, h.sort_order, h.is_primary, false, h.mime_type
from hhc_media_import h join public.products p on p.slug = h.slug
where p.status = 'active'
on conflict (id) do update set
  storage_bucket = excluded.storage_bucket,
  storage_path = excluded.storage_path,
  alt_text = excluded.alt_text,
  width = excluded.width,
  height = excluded.height,
  mime_type = excluded.mime_type;
commit;
""", encoding="utf-8")

with (UPLOAD / "media-upload-manifest.csv").open("w", encoding="utf-8", newline="") as file:
    fields = ["slug", "row", "type", "storage_path", "source_url", "bytes", "sha256", "width", "height", "mime_type"]
    writer = csv.DictWriter(file, fieldnames=fields)
    writer.writeheader()
    for item in sorted(chosen, key=lambda item: item["storage_path"]):
        writer.writerow({field: item[field] for field in fields})

(UPLOAD / "README.md").write_text("""# HHC media prepared for Supabase

Upload the contents of the `hhc` folder to the existing `product-media` bucket, retaining the `hhc/<product slug>/<filename>` paths. There are 424 distinct images and 34 videos across 82 active products. The included CSV gives each file's destination and SHA-256.

The database media rows are staged but unpublished while files are absent. After uploading, run `scripts/activate_hhc_media.sql` from the GitHub repository in the Supabase SQL Editor. It publishes only rows whose Storage objects exist. Existing published images stay available until then.

Two duplicate-title spreadsheet rows were merged into their existing product folders: 37 into 27 and 92 into 62. Nine identical image files were omitted after SHA-256 comparison. The red rows remain excluded.
""", encoding="utf-8")

print(f"Extracted {len(chosen)} files ({Counter(x['media_type'] for x in chosen)}) "
      f"to {UPLOAD}; removed {len(duplicates)} duplicate bytes")
print(f"Wrote {MIGRATION}")

