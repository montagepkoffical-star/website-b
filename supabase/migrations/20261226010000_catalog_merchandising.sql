-- Clear product-led titles based on the supplied catalog and media. Keep slugs stable.
update public.products p set name = titles.name
from (values
  ('hhc-100pcs-disposable-flexible-transparent-plastic-food-storage-45', 'Resealable Food Storage Bags (100 Pack)'),
  ('hhc-3-in-1-knife-sharpener-with-fruit-and-meat-knife-peeler-3-st-4', '3-Stage Knife Sharpener and Peeler Set'),
  ('hhc-3in1-peeler-knife-stainless-steel-multifunctional-fruit-vege-77', '3-in-1 Stainless Steel Peeler and Bottle Opener'),
  ('hhc-4-in-1-multi-function-kitchen-jar-bottle-opener-91', '4-in-1 Jar and Bottle Opener'),
  ('hhc-adjustable-baby-sleeping-support-pillow-anti-roll-cushion-an-65', 'Adjustable Baby Sleep Positioner Pillow'),
  ('hhc-baby-solid-baby-fruit-pacifier-fresh-fruit-feeder-infant-tee-27', 'Silicone Baby Fruit Feeder'),
  ('hhc-bait-ul-maqdis-islamic-print-wall-art-wa0383-89', 'Bait-ul-Maqdis Islamic Wall Art'),
  ('hhc-bear-storage-box-for-clothes-designed-as-a-storage-box-suita-48', 'Bear Print Clothes Storage Box'),
  ('hhc-beautiful-4-pairs-of-earrings-necklace-elegant-design-stylis-52', 'Earrings and Necklace Set (4 Pairs of Earrings)'),
  ('hhc-child-safety-corners-pack-of-4-84', 'Child Safety Corner Guards (Pack of 4)'),
  ('hhc-dherigtech-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-rem-19', 'DherigTech Ear Cleaning Kit (6 Pieces)'),
  ('hhc-dherigtech-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-rem-8', 'DherigTech Ear Cleaning Kit (6 Pieces)'),
  ('hhc-diamond-touch-screen-led-watch-and-bracelet-set-for-women-85', 'LED Watch and Bracelet Set'),
  ('hhc-disposable-plastic-wrap-covers-elastic-tight-food-grade-fres-50', 'Elastic Food Bowl Covers'),
  ('hhc-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-removal-kit-ea-25', 'Ear Cleaning Tool Kit (6 Pieces)'),
  ('hhc-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-removal-kit-ea-29', 'Ear Cleaning Tool Kit (6 Pieces)'),
  ('hhc-egg-shell-opener-cutter-portable-stainless-steel-egg-topper-70', 'Stainless Steel Egg Topper'),
  ('hhc-eidi-cards-pack-of-10-random-designs-59', 'Eidi Cards (Pack of 10)'),
  ('hhc-flexible-fabric-bandages-50-pieces-per-box-78', 'Flexible Fabric Bandages (50 Pack)'),
  ('hhc-foldable-mini-mop-portable-desktop-wet-dry-cleaning-mop-self-62', 'Foldable Mini Desktop Mop'),
  ('hhc-funny-silly-straw-glasses-for-kids-and-adults-creative-flexi-66', 'Silly Straw Glasses'),
  ('hhc-large-capacity-storage-bag-with-cute-dinosaur-print-foldable-49', 'Foldable Dinosaur Print Storage Bag'),
  ('hhc-led-tap-light-self-adhesive-battery-power-cabinet-light-tap-54', 'Stick-On LED Tap Light'),
  ('hhc-luminous-tire-valve-cap-for-car-tire-for-car-motorcycle-bike-72', 'Glow-in-the-Dark Tire Valve Cap'),
  ('hhc-magic-sponge-eraser-cleaner-pack-of-3-93', 'Magic Cleaning Sponges (Pack of 3)'),
  ('hhc-manual-vegetable-drum-cutter-slicer-multifunctional-round-sl-61', 'Manual Rotary Vegetable Slicer'),
  ('hhc-mini-foldable-desktop-mop-portable-mini-cleaning-sponge-mop-68', 'Mini Foldable Sponge Mop'),
  ('hhc-mobile-bubble-grip-silicone-suction-both-side-bubble-grip-cu-46', 'Silicone Suction Phone Grip'),
  ('hhc-morning-sun-finger-trainer-silicone-resistance-band-90', 'Silicone Finger Resistance Trainer'),
  ('hhc-multi-layer-bathroom-storage-rack-space-saving-toilet-organi-69', 'Multi-Level Bathroom Storage Rack'),
  ('hhc-multifunctional-corner-coat-rack-nail-free-installation-spac-67', 'Corner Coat Rack with Storage Shelves'),
  ('hhc-new-unlimited-technology-eternal-writing-pencil-inkless-magi-7', 'Inkless Reusable Pencil'),
  ('hhc-pack-of-2-innovative-3-sided-toothbrush-efficient-cleaning-d-74', 'Three-Sided Toothbrushes (Pack of 2)'),
  ('hhc-painting-kit-for-kids-birthday-return-gift-goodie-bag-mix-de-80', 'Kids Painting Kit'),
  ('hhc-planet-saturn-promise-couple-rings-with-elegant-design-and-s-57', 'Adjustable Saturn Couple Rings'),
  ('hhc-portable-mini-piano-keychain-musical-toy-8-key-electronic-sy-56', '8-Key Mini Piano Keychain'),
  ('hhc-portable-signal-amplifier-booster-antenna-sticker-for-stable-83', 'Phone Signal Booster Sticker'),
  ('hhc-premium-80pcs-car-interior-wipes-quick-shine-dust-removal-st-53', 'Car Interior Cleaning Wipes (80 Pack)'),
  ('hhc-premium-car-interior-cleaning-wipes-quick-shine-dust-removal-47', 'Car Interior Cleaning Wipes (40 Pack)'),
  ('hhc-premium-metal-hijab-magnets-pin-less-scarf-pins-round-square-88', 'Magnetic Hijab Pins'),
  ('hhc-qianhui-shoe-shine-wipes-80-series-quick-cleaning-wet-wipes-76', 'Qianhui Shoe Cleaning Wipes'),
  ('hhc-ramadan-mubarak-sticker-pack-12-uncut-decorative-stickers-60', 'Ramadan Mubarak Stickers (12 Pack)'),
  ('hhc-science-diy-educational-learning-kit-toy-accessory-designed-79', 'Kids DIY Science Kit'),
  ('hhc-self-adhesive-nail-free-wall-hook-hanger-hanging-accessory-d-73', 'Self-Adhesive Wall Hooks (Pack of 10)'),
  ('hhc-silencer-tikki-neon-led-round-light-for-honda-125-only-18', 'Honda 125 Silencer LED Light'),
  ('hhc-superhero-themed-money-box-81', 'Superhero Money Box'),
  ('hhc-table-handy-mini-mop-wash-basin-cleaner-compact-foldable-86', 'Mini Foldable Table Mop'),
  ('hhc-three-sided-deep-cleaning-toothbrush-75', 'Three-Sided Toothbrush'),
  ('hhc-three-sided-ultra-soft-bristle-toothbrush-gentle-oral-care-s-58', 'Ultra-Soft Three-Sided Toothbrushes (Pack of 2)'),
  ('hhc-three-sided-v-shaped-toothbrush-for-adults-soft-pbt-bristles-71', 'Adult Three-Sided Toothbrushes (Pack of 2)'),
  ('hhc-umrah-saving-box-210-000-saving-goal-sold-out-82', 'Umrah Savings Box'),
  ('hhc-warm-washable-soft-coral-velvet-toilet-seat-cover-random-col-55', 'Washable Velvet Toilet Seat Cover'),
  ('hhc-wool-high-neck-zero-size-pack-of-6-87', 'Wool High-Neck Tops (Pack of 6)'),
  ('sticker-drainer-net', 'Adhesive Sink Drain Nets (Pack of 10)'),
  ('silicone-wall-hooks', 'Silicone Wall Hooks (Pack of 10)'),
  ('furniture-moving-wheels', 'Mini Furniture Moving Wheels (Pack of 4)')
) as titles(slug, name)
where p.slug = titles.slug and p.name is distinct from titles.name;

-- Set actual catalog and checkout prices to the closest whole-number price ending in .99.
update public.product_variants v
set price_minor = greatest(99, round((v.price_minor - 99)::numeric / 100) * 100 + 99)::bigint
from public.products p
where v.product_id = p.id and p.status = 'active' and p.currency = 'PKR'
  and v.price_minor % 100 <> 99;

-- Use the inspected product-led image for the phone grip on every storefront surface.
update public.product_media m set is_primary = false
from public.products p
where m.product_id = p.id and p.slug = 'hhc-mobile-bubble-grip-silicone-suction-both-side-bubble-grip-cu-46'
  and m.is_primary;
update public.product_media m set is_primary = true
from public.products p
where m.product_id = p.id and p.slug = 'hhc-mobile-bubble-grip-silicone-suction-both-side-bubble-grip-cu-46'
  and m.storage_path like '%046-Mobile-Bubble-Grip-image-02.jpg' and m.is_published;
