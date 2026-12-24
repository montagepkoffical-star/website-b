-- HHC Products workbook, sheet1, rows 2-93. PKR; price_minor = final selling price x 100.
-- Excluded red rows 3, 5, 6; blank-title rows 31, 32, 42, 63, 64.
-- Duplicate titles: kept rows 27 and 62, skipped rows 37 and 92.
-- Rows with #VALUE! use high sourcing range endpoint + PKR 600, per user.
-- Existing catalog slugs retain their product and variant IDs and media.
begin;
create temporary table hhc_import (
  sheet_row integer primary key, slug text not null unique, name text not null,
  price_minor bigint not null, product_id uuid not null, variant_id uuid not null, sku text not null
) on commit drop;
insert into hhc_import values
  (2, 'led-tap-light', 'LED Tap Light, Stick on Push Button Touch Lights Battery Powered Lights for Closets, Under Cabinets, Counters, Bright Wireless Night Light Indoor Tap Touch Lamp for Kids', 85000, 'e9fef6a3-bc23-58fb-91a1-692e943b951f', 'cb5d5af2-fdcb-55e1-9f59-c308cfac5f46', 'HHC-ROW-2'),
  (4, 'hhc-3-in-1-knife-sharpener-with-fruit-and-meat-knife-peeler-3-st-4', '3-in-1 Knife Sharpener With Fruit And Meat Knife Peeler.3-Stage Diamond Coated Knife Sharpener,Kitchen Helper Three-piece Knife Sharpener Set With a Knife Ceramic peeler', 89900, 'e33e064c-09ef-5e90-8b38-be2d5cb60b98', '55bb81ad-efea-52ae-bde7-90cabf16079b', 'HHC-ROW-4'),
  (7, 'hhc-new-unlimited-technology-eternal-writing-pencil-inkless-magi-7', 'New Unlimited Technology Eternal Writing Pencil Inkless Magic Pen Pencil (random color) MJ KS', 77500, 'edf94531-1480-599e-8beb-4fc457cec674', '4a16ee5b-67d7-54e4-9610-bcf71260317d', 'HHC-ROW-7'),
  (8, 'hhc-dherigtech-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-rem-8', 'DherigTech Ear Wax Cleaning Kit, 6 Pcs Ear Pick Tools, Wax Removal Kit, Ear Cleaning Tool Set, Spring Earwax Cleaner Tool Ear Wax Remover(random color )', 75300, '6db2204c-8ff9-5d0c-8ea8-7b14fd8dbb2b', '5e93f438-572b-5dac-b02d-ef4a06c0300f', 'HHC-ROW-8'),
  (9, 'baby-finger-toothbrush', 'Baby Finger Toothbrush Silicon Toothbrush+Box Children Teeth Clear Soft Silicone Infant Tooth Brush Rubber Cleaning Baby Brush', 72100, '4ad483ac-c865-5383-9dd3-e8b7d3fed80a', 'e037bd6c-a3cd-5663-9e67-3b98f4dbeb41', 'HHC-ROW-9'),
  (10, 'self-dispensing-dish-brush', 'Self Dispensing Cleaning Brush Dish Brush Liquid Soap Plastic Dish Cleaning Brush Home Cleaning Laundry Products Kitchenwar(Random color)', 78500, '8fc294b4-4179-509c-9fc6-7bb6b27dcfac', '04f8af5b-c2a5-53d0-a7ab-3d176e463550', 'HHC-ROW-10'),
  (11, 'silicone-wall-hooks', '10 pcs Wall Decoration Hook Creative Silicone Thumb Key Hanger Hooks', 83900, 'f66784f6-08e4-5e16-98df-e12e434c83ff', '7d660a0f-58dd-51ef-a45a-e2730d0cca27', 'HHC-ROW-11'),
  (12, 'childrens-pencil-holder', '1Pc Children Pencil Holder Tools Silicone Two Finger Ergonomic Posture Correction Tools Pencil Grip Writing Aid Grip(random color)', 69900, 'c9686c67-b5d8-5981-9460-26ed353bf79f', '8e870812-eab5-5946-8ed0-373e78231a02', 'HHC-ROW-12'),
  (13, 'garlic-press-grater', 'Garlic Press Grater Slicer Plastic Grinding Tool Kitchen Accessories(random color )', 75300, 'dc9170cd-bef0-5dfd-939a-1491a446ca52', 'c600da7b-304c-51ce-8546-cef99d5e250d', 'HHC-ROW-13'),
  (14, 'fish-soap-holder', 'Fish Soap Stands for Bathroom Double Layers Plastic Adhesive Waterproof Wall Mounted Bar Soap Dish Holder Rack for Shower Wall, Kitchen, Bathroom Multicolor (Pieces 1)', 77200, '5f6113ba-d4a3-5fcc-9f85-16548c3088d6', '747ed82a-3c70-591e-8320-59c574ddc7f8', 'HHC-ROW-14'),
  (15, 'hand-sanitizer-band', 'Hand Sanitizer Band (Random Color)', 75300, '7676fa00-3b1b-5d49-a06f-1d538ec60e98', 'f9bf55f0-14bb-524b-af6b-ebae5f3aa2f3', 'HHC-ROW-15'),
  (16, 'high-heel-insoles', 'Women Insoles for Shoes High Heel Pad Adjust Size Adhesive Heels Pads Liner Grips Protector Sticker Pain Relief Foot Care Insert(random color)', 71000, '37802e8e-deca-5d5c-be74-ababaf9e91eb', '21452509-e513-51e8-969f-2471704dae25', 'HHC-ROW-16'),
  (17, 'dinosaur-cloth-organizer', 'Baby Dinosaur Cloth Organizer And Storage Handbag Portable | only blue color available.', 76000, '2c94d70f-60a0-5f30-8571-848c9fe79707', '2619640b-df9d-5892-8622-bbe0a4ee35c4', 'HHC-ROW-17'),
  (18, 'hhc-silencer-tikki-neon-led-round-light-for-honda-125-only-18', 'Silencer tikki neon led Round Light for honda 125 only', 73100, '1164eab9-8a60-5bb7-84b4-f78c969bb1b0', '7c43ca87-8384-5e1c-87db-08953351bb1e', 'HHC-ROW-18'),
  (19, 'hhc-dherigtech-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-rem-19', 'DherigTech Ear Wax Cleaning Kit, 6 Pcs Ear Pick Tools, Wax Removal Kit, Ear Cleaning Tool Set, Spring Earwax Cleaner Tool Ear Wax Remover(random color)', 75000, 'ce3c5b7b-883e-5636-99dc-51e32939228d', 'ceacbf5d-994c-58f8-b795-a811a1e0aef2', 'HHC-ROW-19'),
  (20, 'manual-water-pump', 'PureAction Drinking-Water Pump,Manual Water Dispenser', 91500, 'd00594a8-09db-5fcf-85c4-5df34790d2b4', 'ae3a395d-5045-5f71-83e1-e89416adcede', 'HHC-ROW-20'),
  (21, 'large-baby-toothbrush', 'Big Size Baby Toothbrush Toddlers Teeth Cleaning Brush Kids U Shaped Toothbrush', 71600, '0bb6ede4-e7ba-5515-b6d5-72a08525eef4', '872a859b-0dc2-5c4a-9275-c8c051c379c3', 'HHC-ROW-21'),
  (22, 'sticker-drainer-net', 'Pack 10 PCs Multifunctional Sticker Drainer Net for bathroom, kitchen sink bath tub | Window Screen Repair Patches for Door Window Screen', 76400, '0b8a016c-d521-5f36-a459-bcfe2de36871', 'b9e123ca-7517-5a05-82a8-8905acb56dd7', 'HHC-ROW-22'),
  (23, 'blackboard-wall-sticker', 'PVC Vinyl Black Board Wall Sticker Removable, With 2 Pcs Chalks for Kids Bedroom', 73100, '4d5e19b4-710b-54e6-a27a-54c7616859b3', '45544445-3f06-5618-8adf-a8a92298a34c', 'HHC-ROW-23'),
  (24, 'portable-lint-remover', 'Portable Lint Remover Clothes Fuzz Shaver (Random Color)', 74900, '8816f7a9-bc20-5739-a387-1f1ced58a8b9', '1abd5dbf-52a4-5567-a403-adce2ddb7d9e', 'HHC-ROW-24'),
  (25, 'hhc-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-removal-kit-ea-25', 'Ear Wax Cleaning Kit, 6 Pcs Ear Pick Tools, Wax Removal Kit, Ear Cleaning Tool Set, Spring Earwax Cleaner Tool Ear Wax Remover(random color)', 79900, '8f3f1ce7-edb0-5954-af47-5cef36dfbf1a', '7603dc4b-0456-5952-9bc4-d22510600938', 'HHC-ROW-25'),
  (26, 'stainless-steel-tea-infuser', 'Tea Infuser , Stainless Steel Tea Ball Strainer Filter Infuser for Loose Leaf Tea and Mulling Spices', 73700, '4ecee7f3-9852-5770-98a0-2d1deb2bae34', '4e3b037f-48c1-5a14-a2d8-9e1f666c64cc', 'HHC-ROW-26'),
  (27, 'hhc-baby-solid-baby-fruit-pacifier-fresh-fruit-feeder-infant-tee-27', 'Baby Solid Baby Fruit Pacifier Fresh Fruit Feeder Infant Teething Toy Nibbler Teether Pacifier Safe Silicone Pacifier (random color)', 75000, '21e2c1f5-3c84-5398-9a72-1faefc38d8af', 'c96a6ccc-9ce6-5516-a9d9-9dd3602c3ef4', 'HHC-ROW-27'),
  (28, 'u-shaped-baby-toothbrush', '360° U-Shaped Baby Toothbrush | Soft Silicone Kids Oral Care & Teether Brush (Random Color)', 71000, '5086039c-55c7-5af4-8760-8b3f4a0ea361', '5282607b-39e4-5b9b-8be8-583ca0eb294f', 'HHC-ROW-28'),
  (29, 'hhc-ear-wax-cleaning-kit-6-pcs-ear-pick-tools-wax-removal-kit-ea-29', 'Ear Wax Cleaning Kit, 6 Pcs Ear Pick Tools, Wax Removal Kit, Ear Cleaning Tool Set, Spring Earwax Cleaner Tool Ear Wax Remover( random color)', 74900, '3bf165a8-5961-526e-9635-9e793ac9c003', '285548f0-2ba3-5eb2-a31c-0e98adab953b', 'HHC-ROW-29'),
  (30, 'li4-acupressure-clip', 'Sugar Control LI4 Acupressure Point Clip Wearable – Supporting Acupressure Relaxation, Stress Alleviation, Tension Relief and Headache Relief Hand Clip Migraine Pressure Point Clip', 81300, 'a2d19ca3-e3cd-543f-8793-b7b5b348d4ff', '6192364c-7a4e-59d9-ace9-4453106e75a9', 'HHC-ROW-30'),
  (33, 'plastic-bag-dispenser', 'Plastic Bag Holder, Dispenser Hanging Storage Mesh Garbage Big/Trash Bags Organizer Recycling Grocery Shopping Pocket Hanging Containers for Kitchen - Random Color', 74300, '322f6230-7bf7-52c7-8a07-22190c363a8a', '4b2d6113-ec91-5d2b-9ef3-7ca7b9f0a73a', 'HHC-ROW-33'),
  (34, 'mosquito-repellent-wristband', '1 Pc Kid-Friendly Mosquito Repellent Wristband | Anti-Repellent Mosquito Band For Kids (Random color)', 75000, 'a3668503-6dd1-5084-abcd-0c4688eef9be', 'ea0d0ca2-388f-554c-88a9-ec64e442367e', 'HHC-ROW-34'),
  (35, 'baby-spoon-feeder', 'Baby Spoon Feeder Silicone Bottle Feeding (Random Color)', 82200, 'da085dfe-9bcc-56a7-818e-fb3e3ced66c7', 'bf98d450-8761-5179-814b-8c15e07e3d81', 'HHC-ROW-35'),
  (36, 'heartbeat-rings', 'Pack Of 2 Unique Heartbeat Design Charm Ring Stainless Steel Band Rings for Unisex', 74300, '4bda3d39-67fa-5410-be86-2e2d7c72d3b4', 'ed86ec92-91f9-5fc5-b078-479306662790', 'HHC-ROW-36'),
  (38, 'baby-fruit-pacifier', 'Fruit Pacifier/ Fresh Fruit Food Baby , Feeding Safe Fruit Feeder ( Random Color )', 86100, '07de61f6-d3d3-578d-aef1-bfe5f825cc83', '6b7e2a4f-e4c2-5ee4-be57-40603df8c7b5', 'HHC-ROW-38'),
  (39, 'magnetic-curtain-pins', 'Curtain Pins, Curtain Tiebacks, Magnetic, Gap Resistant, Lace | Curtains, Curtain Accessories, Fasteners | Curtains Button Magnet', 93400, '01dfd452-3be3-5faa-9dbb-7ce638730e8a', 'f36e52a8-c0bb-518c-9c96-64fc7eb06aa5', 'HHC-ROW-39'),
  (40, 'newborn-head-pillow', 'Soft Head Shaping Newborn Pillow for Flat Head Prevention, Breathable & Portable Infant Cushion - Baby Head Shaping Pillow - Adjustable Newborn Baby Head Shaping Pillow ( Random Color & Design ) - Without Box', 75600, '4dff28c2-79ae-52e1-9b2d-c532351dbfc6', '6bb9f217-3128-54cb-8882-d0178329a984', 'HHC-ROW-40'),
  (41, 'soft-nano-toothbrush', 'Soft Tooth Brush - Micro Nano Tooth Brush for Sensitive Gums Toothbrush with Extra Soft Floss (Random Color)', 73200, '5048611b-62f0-5763-b221-7e52311e517e', '88d1a485-d624-5e0e-99fa-c5a1f6d81af9', 'HHC-ROW-41'),
  (43, 'furniture-moving-wheels', 'Quality Furniture Moving Wheel - [4 Pcs] | Stainless Steel Mini Swivel Wheels With 360 Degree Rotation For Bins Storage Box', 79700, 'e463efb3-8b90-5a31-a169-6c5421c82f9d', 'cbe3c3ab-7d9e-55f0-a230-dc83471c6dcc', 'HHC-ROW-43'),
  (44, 'smiley-scrub-sponge', 'Smiley Face Scrub Sponge – Mr. & Mrs. Scrub | Gentle on Surfaces, Tough on Messes', 73200, '8cc99583-0be1-568e-8afe-f178c45f7f81', '39b7ea8f-17bd-5af8-8c9c-5920b45b6119', 'HHC-ROW-44'),
  (45, 'hhc-100pcs-disposable-flexible-transparent-plastic-food-storage-45', '100pcs Disposable Flexible Transparent Plastic Food Storage Bags – Resealable & Multi-Purpose - Food-Grade Fresh-Keeping, Dust & Insect-Proof, Kitchen Accessories', 73100, '68b3418d-94f1-5f57-ba60-111e9ad383bb', 'b3ad668f-2f44-568a-9e08-264e390c036a', 'HHC-ROW-45'),
  (46, 'hhc-mobile-bubble-grip-silicone-suction-both-side-bubble-grip-cu-46', 'Mobile Bubble Grip | Silicone Suction Both Side Bubble Grip Cup Phone Strong Holder For Hands-Free Use | Universal Mobile Phone Stand (Random Color)', 69700, 'ff151b83-e8ec-5b70-a5de-01f7027b91cc', 'd1c0019c-d0bf-5475-b706-9ffabca08463', 'HHC-ROW-46'),
  (47, 'hhc-premium-car-interior-cleaning-wipes-quick-shine-dust-removal-47', 'Premium Car Interior Cleaning Wipes – Quick Shine, Dust Removal & Streak-Free (40 Wipes In 1 Box)', 76400, '09ae5796-0dfd-514b-be6f-61713a1d5b9e', '5a98fbb8-7316-5f28-b6d7-62823d6db7e8', 'HHC-ROW-47'),
  (48, 'hhc-bear-storage-box-for-clothes-designed-as-a-storage-box-suita-48', 'Bear Storage Box For Clothes Designed As A Storage Box Suitable For Holding Clothes (Random Colors)', 75900, 'a4aa38bd-4aad-5693-aefe-b59beaf1131b', '924a544c-ece3-5ac3-b9a0-19a507de2734', 'HHC-ROW-48'),
  (49, 'hhc-large-capacity-storage-bag-with-cute-dinosaur-print-foldable-49', 'Large Capacity Storage Bag With Cute Dinosaur Print – Foldable, Durable, And Perfect For Toys, Clothes, And Everyday Organization (Random Color)', 75300, '5932dd48-49f3-5ed1-bbd7-392437baf406', '7bf8a261-2328-5c37-9f29-121f19165b18', 'HHC-ROW-49'),
  (50, 'hhc-disposable-plastic-wrap-covers-elastic-tight-food-grade-fres-50', 'Disposable Plastic Wrap Covers Elastic Tight Food Grade Fresh Keeping Dust Proof Insect Proof Kitchen Accessories', 78000, '6aeb0052-1a49-5ec4-b800-a58dd31b278e', 'fe86cb0d-fafc-5d3f-a230-ff8078a17c2c', 'HHC-ROW-50'),
  (51, 'ear-wax-cleaning-kit', 'Ear Cleaner,The Most Professional Ear Cleaning Master Ear Cleaning Kit,Ear Cleaner Earwax Removal Tools with Pu Leather Case', 69800, '051a6d4d-bee5-5852-b20a-35f111bf4078', '4116ec1f-8077-531b-9710-0188a9205155', 'HHC-ROW-51'),
  (52, 'hhc-beautiful-4-pairs-of-earrings-necklace-elegant-design-stylis-52', 'Beautiful 4 Pairs Of Earrings & Necklace Elegant Design Stylish Look Comfortable Wear Durable Quality', 82900, '1386abe2-6259-59c5-ad10-710544665192', 'fd61283b-53fe-5ce0-b70f-2c7a4e75ab17', 'HHC-ROW-52'),
  (53, 'hhc-premium-80pcs-car-interior-wipes-quick-shine-dust-removal-st-53', 'Premium 80Pcs Car Interior Wipes – Quick Shine, Dust Removal & Streak-Free', 85100, 'c9a6fef3-d3ec-568e-bb95-4c7896cd3f47', 'ff96d81c-e38c-5551-ae19-f8e13ce681f6', 'HHC-ROW-53'),
  (54, 'hhc-led-tap-light-self-adhesive-battery-power-cabinet-light-tap-54', 'LED Tap Light Self Adhesive | Battery Power Cabinet Light | Tap Touch Night Lamp (1 Piece)', 75300, 'c70de2db-38b2-589e-99ab-b9d0d76e9f99', 'a84e6ff4-931b-5f46-9ea0-b73e7f3e39c1', 'HHC-ROW-54'),
  (55, 'hhc-warm-washable-soft-coral-velvet-toilet-seat-cover-random-col-55', 'Warm Washable Soft Coral Velvet Toilet Seat Cover | Random Colour', 84000, '9a39c2d1-3667-5fd5-91c1-ef691ae0c25d', 'f02db47d-f2b5-5727-aa1c-c158d6cfbe03', 'HHC-ROW-55'),
  (56, 'hhc-portable-mini-piano-keychain-musical-toy-8-key-electronic-sy-56', 'Portable Mini Piano Keychain Musical Toy - 8 Key Electronic Synthesizer Bag Charm, Interactive Birthday Gift & Party Favor - Random Colors', 84000, '1641fe75-e9c0-5150-9f18-bf32bedc385f', 'e70c1977-1ad5-5e31-b84d-c74daa46a999', 'HHC-ROW-56'),
  (57, 'hhc-planet-saturn-promise-couple-rings-with-elegant-design-and-s-57', 'Planet Saturn Promise Couple Rings With Elegant Design And Symbolic Meaning For Special Bond Adjustable Size', 91500, 'bac48123-6633-5c07-bf8d-1deca38527b8', 'cc90012a-05a9-5575-b970-5937c9d60c2d', 'HHC-ROW-57'),
  (58, 'hhc-three-sided-ultra-soft-bristle-toothbrush-gentle-oral-care-s-58', 'Three-Sided Ultra Soft Bristle Toothbrush – Gentle Oral Care Safety Teeth Cleaning Brush | Pack of 2', 83900, 'b8be8bd6-5b9d-5ac5-a244-3b3764577d30', 'df933a98-c1e7-5fcb-91ae-fcbc9ab32e81', 'HHC-ROW-58'),
  (59, 'hhc-eidi-cards-pack-of-10-random-designs-59', 'Eidi Cards – Pack of 10 (Random Designs)', 75300, 'cf208db1-60d9-5fdd-a79e-5663b4cce2b4', '377a33b2-5ca5-5195-908e-fcfb831f98f2', 'HHC-ROW-59'),
  (60, 'hhc-ramadan-mubarak-sticker-pack-12-uncut-decorative-stickers-60', 'Ramadan Mubarak Sticker Pack – 12 Uncut Decorative Stickers', 75300, '04c3bfeb-8acc-55ac-906e-face8bb05b21', '15b916b6-0e19-55f8-abf4-82614361243d', 'HHC-ROW-60'),
  (61, 'hhc-manual-vegetable-drum-cutter-slicer-multifunctional-round-sl-61', 'Manual Vegetable Drum cutter Slicer Multifunctional Round Slicer Kitchen Gadget (random color)', 159800, '10136701-f435-5b32-a295-c02fc937b924', '61bb9545-a80d-534f-ab84-5cfb439c8387', 'HHC-ROW-61'),
  (62, 'hhc-foldable-mini-mop-portable-desktop-wet-dry-cleaning-mop-self-62', 'Foldable Mini Mop | Portable Desktop Wet & Dry Cleaning Mop | Self-Squeezing', 84900, 'faabf934-d50e-52ff-aa25-30917f0c2fc8', 'e4058431-b2ae-5231-bd71-856b71d256c6', 'HHC-ROW-62'),
  (65, 'hhc-adjustable-baby-sleeping-support-pillow-anti-roll-cushion-an-65', 'Adjustable Baby Sleeping Support Pillow Anti Roll Cushion And Neck Protection Infant Sleep Positioner | Random Colour', 75300, '6961411d-4e43-5f43-8f7d-0d8fe092bc05', '770cf34d-acd3-547f-992e-089d96bf8c84', 'HHC-ROW-65'),
  (66, 'hhc-funny-silly-straw-glasses-for-kids-and-adults-creative-flexi-66', 'Funny Silly Straw Glasses for Kids and Adults - Creative Flexible Drinking Straw Eyeglasses Fun Party Accessory (Random Color)', 75200, '9cf38b63-83f4-5d01-99f4-9aee55c333d7', 'c8de8b5f-dc4e-57e0-8dec-b5d6fd085ddc', 'HHC-ROW-66'),
  (67, 'hhc-multifunctional-corner-coat-rack-nail-free-installation-spac-67', 'Multifunctional Corner Coat Rack | Nail-Free Installation | Space-Saving Coat & Storage Organizer | Waterproof & Durable | 3 Layers | Random Colour', 334500, '027062d7-2793-5a21-ae4f-8c779fd68bbb', '3440fcc2-f6cc-5852-bd75-6e115394b74e', 'HHC-ROW-67'),
  (68, 'hhc-mini-foldable-desktop-mop-portable-mini-cleaning-sponge-mop-68', 'Mini Foldable Desktop Mop – Portable Mini Cleaning Sponge Mop bathroom tiles, and small spaces', 85000, 'e25cfbd2-7509-5430-840d-20171dcec7cd', 'cc698955-5fc0-5a8e-b246-c880bbde47aa', 'HHC-ROW-68'),
  (69, 'hhc-multi-layer-bathroom-storage-rack-space-saving-toilet-organi-69', 'Multi-Layer Bathroom Storage Rack | Space-Saving Toilet Organizer | Strong Carbon Steel Shelf For Towels & Toiletries', 302100, 'a0a27bcb-6dcb-5ec9-a985-4e70595fbe2f', 'eb4e6730-a483-5259-ae54-18d53f7e3832', 'HHC-ROW-69'),
  (70, 'hhc-egg-shell-opener-cutter-portable-stainless-steel-egg-topper-70', 'Egg Shell Opener Cutter – Portable Stainless Steel Egg Topper Tool for Boiled Eggs (Random Color)', 74200, '7f40a94f-8dff-5621-a249-14e37947e2f9', 'd5a58f6c-4b57-599a-bc2a-4650a737cd40', 'HHC-ROW-70'),
  (71, 'hhc-three-sided-v-shaped-toothbrush-for-adults-soft-pbt-bristles-71', 'Three-Sided V-Shaped Toothbrush for Adults, Soft PBT Bristles with 360° Deep Cleaning, Non-Slip Handle & Built-In Tongue Scraper Packet of 2 Brushes Random Colors', 83400, '117d4a69-917b-5c57-9b8a-573290385934', '2c939ba0-38b6-51e7-9644-89c39dd78e1a', 'HHC-ROW-71'),
  (72, 'hhc-luminous-tire-valve-cap-for-car-tire-for-car-motorcycle-bike-72', 'Luminous Tire Valve Cap For Car Tire For Car Motorcycle Bike Glowing Tire - Automotive Accessory (Random Color)', 80700, '20e81321-b987-54fb-8cd6-a641efebd089', 'f611e476-8c52-57ac-9c95-b11aa8af45e7', 'HHC-ROW-72'),
  (73, 'hhc-self-adhesive-nail-free-wall-hook-hanger-hanging-accessory-d-73', 'Self Adhesive Nail Free Wall Hook Hanger - Hanging Accessory Designed For Item Organization And Daily Storage Routine (Pack of 10)', 75300, '5827aae5-891a-588f-bcea-ac6c42be95f0', '5c53dec1-bf8a-5d81-bca6-0afe7f46131a', 'HHC-ROW-73'),
  (74, 'hhc-pack-of-2-innovative-3-sided-toothbrush-efficient-cleaning-d-74', 'Pack Of 2 Innovative 3 Sided Toothbrush Efficient Cleaning Design One Minute Equals Three Minutes Compact Comfortable Grip For Daily Oral Care | Random Colour', 82400, '33139c73-c16b-567d-be7f-5b940e1b2e94', 'c17bb5a0-ee92-5821-aad3-2c8ed22fcfc4', 'HHC-ROW-74'),
  (75, 'hhc-three-sided-deep-cleaning-toothbrush-75', 'Three-Sided Deep Cleaning Toothbrush', 84900, '4d392a48-38c6-54b7-bd44-abec9cbec224', '1e392603-7838-5424-a219-fd45d8797237', 'HHC-ROW-75'),
  (76, 'hhc-qianhui-shoe-shine-wipes-80-series-quick-cleaning-wet-wipes-76', 'Qianhui Shoe Shine Wipes (80 Series) - Quick Cleaning Wet Wipes', 75300, '84d467b2-eb11-5b01-9e71-471b815079d6', '96e25fa1-b1d9-5922-8695-88119f764d07', 'HHC-ROW-76'),
  (77, 'hhc-3in1-peeler-knife-stainless-steel-multifunctional-fruit-vege-77', '3in1 Peeler Knife Stainless Steel | Multifunctional Fruit & Vegetable Peeler With Wooden Handle | Kitchen Vegetable Cutter Slicer Tool & Bottle Opener', 86000, '3a77476c-608c-51d7-bd54-e380ad2383a9', '205ddfa8-ceee-5100-9de9-e3d653ec99f3', 'HHC-ROW-77'),
  (78, 'hhc-flexible-fabric-bandages-50-pieces-per-box-78', 'Flexible Fabric Bandages (50 Pieces Per Box)', 76400, '5a979c9f-2458-5de7-a7fb-e1ce0e1b7936', 'e56ad48c-e60f-5a6c-8c84-690da0bac579', 'HHC-ROW-78'),
  (79, 'hhc-science-diy-educational-learning-kit-toy-accessory-designed-79', 'Science DIY Educational Learning Kit - Toy Accessory Designed For Entertainment And Daily Play Routine (Random Color)', 82400, '91ca332e-8adf-5965-b855-8706482ae7f9', '12cab63c-695b-5753-93af-5fec157d0ae0', 'HHC-ROW-79'),
  (80, 'hhc-painting-kit-for-kids-birthday-return-gift-goodie-bag-mix-de-80', 'painting kit For Kids/Birthday Return Gift/Goodie Bag mix design', 69900, '02e29baf-7b84-5b3d-9520-a9ffaf05b694', 'eba228e9-4cf7-578d-a56e-8f121a2c57eb', 'HHC-ROW-80'),
  (81, 'hhc-superhero-themed-money-box-81', 'Superhero Themed Money Box', 74800, 'f3049010-0bff-5601-abed-69d30f310a1c', 'e66b9e53-0c15-5572-97a2-0ba72768dc0a', 'HHC-ROW-81'),
  (82, 'hhc-umrah-saving-box-210-000-saving-goal-sold-out-82', 'Umrah Saving Box - 210,000 Saving Goal (Sold Out)', 78000, '360c1991-f952-5210-a80d-d5262a3e9c5d', '9f33e4e1-e783-5429-b842-795a9e29b904', 'HHC-ROW-82'),
  (83, 'hhc-portable-signal-amplifier-booster-antenna-sticker-for-stable-83', 'Portable Signal Amplifier Booster Antenna Sticker for Stable Calls & Internet', 74800, '92627f42-c52a-55a5-b4ab-c0d7ff1db164', '808c151d-c7b4-5487-9989-0039479a84d2', 'HHC-ROW-83'),
  (84, 'hhc-child-safety-corners-pack-of-4-84', 'Child Safety Corners (Pack of 4)', 86100, '5c609170-ecb2-58c8-91d7-fbb7747f6a86', '1d622e00-6d12-5102-9a78-ffbe48568e60', 'HHC-ROW-84'),
  (85, 'hhc-diamond-touch-screen-led-watch-and-bracelet-set-for-women-85', 'Diamond Touch Screen LED Watch and Bracelet Set for Women', 116400, 'c003d9c0-8931-5b7a-b336-3daa1559e979', '929486ac-fe7c-526d-b40b-7178c3bb3c95', 'HHC-ROW-85'),
  (86, 'hhc-table-handy-mini-mop-wash-basin-cleaner-compact-foldable-86', 'Table Handy Mini Mop & Wash Basin Cleaner – Compact & Foldable', 88300, 'ac9d7b71-26e5-5633-97b7-09eb15ed2728', '4131c3d4-0b5b-516e-a5aa-87e47b3509aa', 'HHC-ROW-86'),
  (87, 'hhc-wool-high-neck-zero-size-pack-of-6-87', 'Wool High Neck - Zero Size (Pack of 6)', 75300, '07e069fe-6cf3-588a-bd37-55de1eb58f10', '3ce36b10-e049-5654-abaa-024cae60d515', 'HHC-ROW-87'),
  (88, 'hhc-premium-metal-hijab-magnets-pin-less-scarf-pins-round-square-88', 'Premium Metal Hijab Magnets - Pin-less Scarf Pins (Round & Square)', 74100, 'debe2f8e-1ca4-527a-813a-0f81732dbf54', 'b0e71b46-1cdf-5383-97e6-f30f3d51e8ba', 'HHC-ROW-88'),
  (89, 'hhc-bait-ul-maqdis-islamic-print-wall-art-wa0383-89', 'Bait-ul-Maqdis Islamic Print Wall Art (WA0383)', 81800, '93db7779-c9e3-583e-a6f8-13ece0f4ca65', 'be066639-26da-52e0-84fe-c65e5edfb7df', 'HHC-ROW-89'),
  (90, 'hhc-morning-sun-finger-trainer-silicone-resistance-band-90', 'Morning Sun Finger Trainer Silicone Resistance Band', 85100, 'de0ae0f8-9c70-5d57-8dc2-2b4a753caa03', '7d99fb5c-c905-55e3-ae16-c4cdf5483a88', 'HHC-ROW-90'),
  (91, 'hhc-4-in-1-multi-function-kitchen-jar-bottle-opener-91', '4-in-1 Multi-function Kitchen Jar & Bottle Opener', 73500, '6c9385e8-e040-59d6-a1f7-0ed3ea7c8195', '4044fe6a-ac71-594f-91b4-e183b19d57c5', 'HHC-ROW-91'),
  (93, 'hhc-magic-sponge-eraser-cleaner-pack-of-3-93', 'Magic Sponge Eraser Cleaner Pack Of 3', 75300, 'c9ed2c26-8a9b-5c30-84f4-616fa75dfda4', 'd6a47a10-56ae-5a4d-8222-89f436f697b0', 'HHC-ROW-93');

-- Existing red products were already imported. Remove them from the active catalog.
update public.products set status = 'archived', published_at = null
where slug in ('rotating-spoon-holder', 'baby-safety-cabinet-lock', 'refrigerator-door-lock');

-- Keep established names, images, categories, and identifiers for existing products.
update public.products p set status = 'active', published_at = coalesce(p.published_at, now())
from hhc_import h where p.slug = h.slug;

insert into public.products (id, slug, name, status, published_at, currency)
select h.product_id, h.slug, h.name, 'active', now(), 'PKR'
from hhc_import h where not exists (select 1 from public.products p where p.slug = h.slug)
on conflict (slug) do nothing;

-- Place new products in the established broad category until merchandising is reviewed.
insert into public.product_categories (product_id, category_id, is_primary)
select p.id, c.id, true from hhc_import h
join public.products p on p.slug = h.slug
join public.categories c on c.slug = 'everyday-essentials'
where not exists (select 1 from public.product_categories pc where pc.product_id = p.id)
on conflict do nothing;

-- Correct earlier sourcing-price entries and add one default variant per new product.
update public.product_variants v set price_minor = h.price_minor,
  compare_at_price_minor = null
from hhc_import h join public.products p on p.slug = h.slug
where v.product_id = p.id and v.is_default;

insert into public.product_variants
  (id, product_id, sku, option_signature, price_minor, is_default,
   inventory_mode, stock_quantity, availability_status)
select h.variant_id, p.id, h.sku, '', h.price_minor, true,
  'supplier', null, case when h.sheet_row = 82 then 'out_of_stock' else 'unknown' end
from hhc_import h join public.products p on p.slug = h.slug
where not exists (select 1 from public.product_variants v where v.product_id = p.id)
on conflict (sku) do nothing;
commit;

