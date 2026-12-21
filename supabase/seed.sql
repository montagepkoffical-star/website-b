-- Base catalog categories. Real products are imported by migration.
BEGIN;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000004', NULL, 'home-and-living', 'Home & Living', NULL, true, 1) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000005', NULL, 'kitchen-essentials', 'Kitchen Essentials', NULL, true, 2) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000006', NULL, 'tech-and-gadgets', 'Tech & Gadgets', NULL, true, 3) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000007', NULL, 'travel-and-everyday', 'Travel & Everyday', NULL, true, 4) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000008', NULL, 'personal-care', 'Personal Care', NULL, true, 5) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000001', NULL, 'everyday-essentials', 'Everyday essentials', NULL, true, 100) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('ebfc24d7-b228-4d9d-b323-be6c050219d7', NULL, 'home-accents', 'Home Accents', NULL, true, 10) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('5644095f-51d4-480e-bc28-e0040ff8818c', NULL, 'kitchen-tools', 'Kitchen Tools', NULL, true, 11) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('b412f91c-8fd3-47d2-b5ff-a24c715b844b', NULL, 'desk-tech', 'Desk Tech', NULL, true, 12) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('64600f11-e11a-48d3-adaf-81800a1d25f4', NULL, 'travel-accessories', 'Travel Accessories', NULL, true, 13) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('7dab82bd-67b7-49d1-accc-e09f8dcdfbf4', NULL, 'personal-essentials', 'Personal Essentials', NULL, true, 14) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('57e33e95-8764-458f-b4ab-caeb4452c823', NULL, 'stationery', 'Stationery', NULL, true, 15) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'drinkware', 'Drinkware', NULL, true, 100) ON CONFLICT DO NOTHING;
INSERT INTO public.categories (id, parent_id, slug, name, description, is_active, sort_order) VALUES ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'food-and-drink', 'Food and drink', NULL, true, 100) ON CONFLICT DO NOTHING;
COMMIT;
