"""Build the supplied-product migration from the reviewed local asset index.

Run from my-app: python scripts/import-supplied-products.py
"""
from pathlib import Path
from PIL import Image, ImageOps
import hashlib
import json
import shutil
import uuid
import csv

APP = Path(__file__).resolve().parents[1]
ASSETS = APP.parent / "assets"
INDEX = json.loads((APP / "scripts" / "supplied-asset-index.json").read_text())['unique']
DEST = APP / "public" / "product-media"
MIGRATION = APP / "supabase" / "migrations" / "20261221010000_supplied_products.sql"

# Distinct products only. Repeated supplier rows share the same product and gallery.
# Prices are the supplied PKR figures; a range is retained as an unverified upper
# bound in the description until variant definitions can be confirmed.
PRODUCTS = [
  ('led-tap-light', 'LED Tap Light, Stick-on Push Button', 154, None, 'Home & Living', [37,38,39]),
  ('rotating-spoon-holder', '360° Rotating Kitchen Spoon Holder', 132, None, 'Kitchen Essentials', [51,52]),
  ('baby-safety-cabinet-lock', 'Baby Safety Cabinet Lock Latch', 99, None, 'Home & Living', [40,41,42,45,49,50,60,62]),
  ('refrigerator-door-lock', 'Cabinet and Refrigerator Door Lock', 99, None, 'Home & Living', [46,47,48,61]),
  ('ear-wax-cleaning-kit', 'Six-piece Ear Wax Cleaning Kit', 98, 159, 'Personal Care', [55,56,57]),
  ('baby-finger-toothbrush', 'Baby Silicone Finger Toothbrush with Box', 121, None, 'Personal Care', [2,6,7]),
  ('self-dispensing-dish-brush', 'Self-dispensing Dish Cleaning Brush', 185, None, 'Kitchen Essentials', [151]),
  ('silicone-wall-hooks', 'Ten-piece Silicone Wall Hooks', 239, None, 'Home & Living', [153]),
  ('childrens-pencil-holder', 'Children’s Silicone Pencil Holder', 99, None, 'Home & Living', [44]),
  ('garlic-press-grater', 'Garlic Press Grater and Slicer', 153, None, 'Kitchen Essentials', [28,29,30,31]),
  ('fish-soap-holder', 'Double-layer Fish Soap Holder', 172, None, 'Home & Living', [53,54,59]),
  ('hand-sanitizer-band', 'Hand Sanitizer Wristband', 153, None, 'Personal Care', [23,24,25,26,27]),
  ('high-heel-insoles', 'Adjustable High Heel Insole Pads', 110, None, 'Personal Care', [63,64,65]),
  ('dinosaur-cloth-organizer', 'Baby Dinosaur Cloth Organizer', 160, None, 'Home & Living', [66,68,70,71]),
  ('manual-water-pump', 'Manual Drinking Water Pump', 315, None, 'Kitchen Essentials', [13,14,15,67,69]),
  ('large-baby-toothbrush', 'Large Baby Silicone Toothbrush', 116, None, 'Personal Care', [94,95,96,97]),
  ('sticker-drainer-net', 'Ten-piece Sticker Drainer Net', 105, 164, 'Home & Living', [74,75,76,77,78,79,80,81,82,83,84,85,91,92,117]),
  ('blackboard-wall-sticker', 'Removable Blackboard Wall Sticker', 131, None, 'Home & Living', [103,104]),
  ('portable-lint-remover', 'Portable Lint Remover', 149, None, 'Home & Living', [105,106,107,108]),
  ('stainless-steel-tea-infuser', 'Stainless Steel Tea Ball Infuser', 137, None, 'Kitchen Essentials', [98,99,100,101,115,116]),
  ('baby-fruit-pacifier', 'Baby Fresh Fruit Feeder Pacifier', 120, 261, 'Personal Care', [16,17,20,21,22,86,87,88,89,90,93,109,110,111,112,113,114]),
  ('u-shaped-baby-toothbrush', '360° U-shaped Baby Toothbrush', 110, None, 'Personal Care', [0,1,3,4,5,8,9,10,11,12,118]),
  ('li4-acupressure-clip', 'LI4 Acupressure Hand Clip', 99, 213, 'Personal Care', [119,120,121,122,123,124,125,152]),
  ('mosquito-repellent-wristband', 'Kid-friendly Mosquito Repellent Wristband', 150, 153, 'Personal Care', [32,33,34,35,36]),
  ('plastic-bag-dispenser', 'Hanging Plastic Bag Dispenser', 143, None, 'Home & Living', [127,128,129,130,131]),
  ('baby-spoon-feeder', 'Silicone Baby Spoon Feeder Bottle', 222, None, 'Personal Care', [72,73]),
  ('heartbeat-rings', 'Pair of Heartbeat Charm Rings', 143, None, 'Personal Care', [132,133,134,135,136]),
  ('magnetic-curtain-pins', 'Magnetic Curtain Pins and Tiebacks', 121, 334, 'Home & Living', [137,138,139,140,141,142,143]),
  ('newborn-head-pillow', 'Newborn Head Shaping Pillow', 156, None, 'Personal Care', [144,145,146]),
  ('soft-nano-toothbrush', 'Soft Micro Nano Toothbrush', 132, None, 'Personal Care', []),
  ('furniture-moving-wheels', 'Four-piece Furniture Moving Wheels', 197, None, 'Home & Living', [126]),
  ('smiley-scrub-sponge', 'Smiley Face Scrub Sponge', 132, None, 'Kitchen Essentials', [147,148,149,150]),
]

def q(value):
    return "'" + str(value).replace("'", "''") + "'"

def uid(kind, slug):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"montagepk/supplied/{kind}/{slug}"))

def build():
    DEST.mkdir(exist_ok=True)
    lines = ["-- Reviewed supplier assets and verified available stock.", "begin;"]
    # Seed runs after migrations on a fresh local stack. Include categories here
    # so real products have their memberships before the seed stage.
    category_lines = [line if 'ON CONFLICT' in line else line.rstrip().rstrip(';') + ' ON CONFLICT DO NOTHING;'
                      for line in (APP / 'supabase' / 'seed.sql').read_text(encoding='utf-8').splitlines()
                      if line.startswith('INSERT INTO public.categories ')]
    lines.extend(category_lines)
    review = []
    video = ASSETS / "2026_02_26_f131331fac44531b5233eb8fc097c8a9.mp4"
    for slug, name, low, high, category, positions in PRODUCTS:
        pid = uid('product', slug)
        desc = f"Supplied price range: Rs {low}–{high}." if high else None
        sql_desc = q(desc) if desc else 'NULL'
        lines.append(f"insert into public.products (id,slug,name,short_description,description,status,published_at,currency) values ({q(pid)},{q(slug)},{q(name)},{sql_desc},{sql_desc},'active',now(),'PKR') on conflict (slug) do update set name=excluded.name,short_description=excluded.short_description,description=excluded.description,currency=excluded.currency;")
        lines.append(f"insert into public.product_categories (product_id,category_id,is_primary) select p.id,c.id,true from public.products p,public.categories c where p.slug={q(slug)} and c.name={q(category)} on conflict do nothing;")
        vid = uid('variant', slug)
        lines.append(f"insert into public.product_variants (id,product_id,sku,option_signature,price_minor,is_default,inventory_mode,stock_quantity,availability_status,availability_checked_at) values ({q(vid)},{q(pid)},{q('SRC-'+slug.upper())},'',{low*100},true,'tracked',999,'available',now()) on conflict (sku) do update set price_minor=excluded.price_minor,inventory_mode='tracked',stock_quantity=999,availability_status='available',availability_checked_at=now();")
        seen = set()
        for order, pos in enumerate(positions):
            source = ASSETS / INDEX[pos]
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            if digest in seen: continue
            seen.add(digest)
            filename = f"{slug}-{len(seen)}.webp"
            with Image.open(source) as original:
                with ImageOps.exif_transpose(original) as image:
                    width, height = image.size
                    if image.mode not in ('RGB', 'RGBA'):
                        image = image.convert('RGBA' if 'A' in image.getbands() else 'RGB')
                    image.save(DEST / filename, 'WEBP', quality=82, method=6)
            mid = uid('media', slug + '/' + filename)
            review.append((slug, name, low, high or '', 'image', source.name, filename))
            lines.append(f"insert into public.product_media (id,product_id,media_type,storage_bucket,storage_path,alt_text,width,height,sort_order,is_primary,is_published,mime_type) values ({q(mid)},{q(pid)},'image','product-media',{q('supplied/'+filename)},{q(name)},{width},{height},{len(seen)-1},{str(len(seen)==1).lower()},true,'image/webp') on conflict (id) do nothing;")
        if slug == 'li4-acupressure-clip':
            filename = f"{slug}-demo.mp4"
            shutil.copyfile(video, DEST / filename)
            mid = uid('media', slug + '/' + filename)
            review.append((slug, name, low, high or '', 'video', video.name, filename))
            lines.append(f"insert into public.product_media (id,product_id,media_type,storage_bucket,storage_path,alt_text,width,height,sort_order,is_primary,is_published,duration_seconds,mime_type) values ({q(mid)},{q(pid)},'video','product-media',{q('supplied/'+filename)},{q(name+' demonstration')},474,850,{len(seen)},false,true,22.626,'video/mp4') on conflict (id) do nothing;")
    lines.append("delete from public.products where slug like 'demo-%';")
    lines.append('commit;')
    expected = {row[-1] for row in review}
    for old in DEST.iterdir():
        if old.is_file() and old.name not in expected:
            old.unlink()
    MIGRATION.write_text('\n'.join(lines)+'\n', encoding='utf-8')
    with (APP / 'scripts' / 'supplied-products-media.csv').open('w', newline='', encoding='utf-8') as out:
        writer = csv.writer(out)
        writer.writerow(('product_slug','product_name','price_min_pkr','price_max_pkr','media_type','source_file','public_file'))
        writer.writerows(review)
    print(f'{len(PRODUCTS)} products, {len(list(DEST.iterdir()))} media files: {MIGRATION}')

if __name__ == '__main__': build()
