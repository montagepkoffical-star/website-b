-- LOCAL DEVELOPMENT ONLY. These are fictional catalog records and illustrative
-- random photos, not supplier-verified merchandise or product photography.
begin;
create temporary table demo_seed (slug text, name text, category text, price_minor bigint, summary text) on commit drop;
insert into demo_seed values
('demo-curated-ceramic-mug','Ceramic Everyday Mug','home-accents',1499,'A simple everyday mug for a local storefront preview.'),
('demo-curated-cotton-throw','Cotton Texture Throw','home-accents',3499,'A soft home accent for a local storefront preview.'),
('demo-curated-desk-planter','Small Desk Planter','home-accents',1899,'A compact planter for a local storefront preview.'),
('demo-curated-table-lamp','Compact Table Lamp','home-accents',4299,'A table light for a local storefront preview.'),
('demo-curated-wall-clock','Minimal Wall Clock','home-accents',2899,'A simple wall clock for a local storefront preview.'),
('demo-curated-chopping-board','Everyday Chopping Board','kitchen-tools',2299,'A kitchen board for a local storefront preview.'),
('demo-curated-measuring-jug','Clear Measuring Jug','kitchen-tools',1299,'A measuring jug for a local storefront preview.'),
('demo-curated-utensil-set','Kitchen Utensil Set','kitchen-tools',2599,'A kitchen tool set for a local storefront preview.'),
('demo-curated-storage-jars','Kitchen Storage Jars','kitchen-tools',3299,'Storage jars for a local storefront preview.'),
('demo-curated-lunch-container','Reusable Lunch Container','kitchen-tools',1999,'A reusable container for a local storefront preview.'),
('demo-curated-usb-lamp','USB Desk Light','desk-tech',2499,'A desk light for a local storefront preview.'),
('demo-curated-cable-organizer','Cable Organizer Kit','desk-tech',1199,'A cable organizer for a local storefront preview.'),
('demo-curated-phone-stand','Adjustable Phone Stand','desk-tech',1599,'A phone stand for a local storefront preview.'),
('demo-curated-mouse-pad','Soft Desk Mat','desk-tech',2199,'A desk mat for a local storefront preview.'),
('demo-curated-compact-speaker','Compact Bluetooth Speaker','desk-tech',3999,'A portable speaker for a local storefront preview.'),
('demo-curated-travel-pouch','Travel Organizer Pouch','travel-accessories',1699,'A travel pouch for a local storefront preview.'),
('demo-curated-packing-cubes','Packing Cube Set','travel-accessories',2899,'Packing cubes for a local storefront preview.'),
('demo-curated-neck-pillow','Travel Neck Pillow','travel-accessories',2499,'A travel pillow for a local storefront preview.'),
('demo-curated-folding-bag','Foldable Day Bag','travel-accessories',2299,'A foldable bag for a local storefront preview.'),
('demo-curated-luggage-tag','Luggage Tag Pair','travel-accessories',999,'Luggage tags for a local storefront preview.'),
('demo-curated-hand-mirror','Compact Hand Mirror','personal-essentials',1299,'A compact mirror for a local storefront preview.'),
('demo-curated-wash-bag','Wash Bag','personal-essentials',1999,'A wash bag for a local storefront preview.'),
('demo-curated-hair-brush','Everyday Hair Brush','personal-essentials',1599,'A hair brush for a local storefront preview.'),
('demo-curated-soap-dish','Ceramic Soap Dish','personal-essentials',1399,'A soap dish for a local storefront preview.'),
('demo-curated-cotton-towels','Cotton Hand Towel Pair','personal-essentials',2299,'Hand towels for a local storefront preview.'),
('demo-curated-notebook','Lined Notebook','stationery',1199,'A lined notebook for a local storefront preview.'),
('demo-curated-pen-set','Everyday Pen Set','stationery',999,'A pen set for a local storefront preview.'),
('demo-curated-desk-tray','Desk Organizer Tray','stationery',1799,'A desk tray for a local storefront preview.'),
('demo-curated-page-markers','Page Marker Set','stationery',899,'Page markers for a local storefront preview.'),
('demo-curated-weekly-planner','Weekly Desk Planner','stationery',1499,'A weekly planner for a local storefront preview.');

insert into public.categories(slug,name,sort_order) values
('home-accents','Home Accents',10),('kitchen-tools','Kitchen Tools',11),('desk-tech','Desk Tech',12),
('travel-accessories','Travel Accessories',13),('personal-essentials','Personal Essentials',14),('stationery','Stationery',15)
on conflict(slug) do nothing;

insert into public.products(slug,name,short_description,description,card_attribute,status,published_at,currency)
select slug,name,summary,summary || ' Demo data: confirm actual specifications and imagery with a supplier before selling.',
'Demo product','active',now(),'EUR' from demo_seed on conflict(slug) do nothing;

insert into public.product_categories(product_id,category_id,is_primary)
select p.id,c.id,true from demo_seed d join public.products p on p.slug=d.slug join public.categories c on c.slug=d.category
on conflict(product_id,category_id) do nothing;

insert into public.product_variants(product_id,sku,title,option_signature,price_minor,is_default,stock_quantity,availability_status,availability_checked_at)
select p.id,upper(replace(d.slug,'demo-curated-','DEMO-')),'Default','default',d.price_minor,true,50,'available',now()
from demo_seed d join public.products p on p.slug=d.slug on conflict(sku) do nothing;

-- Keep the five original local demo items usable alongside the new catalog.
update public.product_variants set stock_quantity=50,availability_status='available',availability_checked_at=now()
where sku in ('DEMO-BOTTLE','DEMO-TUMBLER','DEMO-DAILY','DEMO-LUNCH','DEMO-BLENDER');

insert into public.product_media(product_id,media_type,external_url,alt_text,width,height,sort_order,is_primary,is_published)
select p.id,'image','https://picsum.photos/seed/' || d.slug || '/800/800',
'Illustrative placeholder photo; actual product may differ',800,800,0,true,true
from demo_seed d join public.products p on p.slug=d.slug
where not exists (select 1 from public.product_media m where m.product_id=p.id);
commit;
