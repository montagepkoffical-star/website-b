-- General shopping guidance; no delivery, returns or payment promises.
insert into public.homepage_faqs (slug, question, answer, sort_order, show_on_homepage, is_published)
values
  ('browse-products', 'How do I browse the products?', 'Choose a category or use Shop all products to explore the catalog. Each product page shows its current details and available options.', 10, true, true),
  ('find-options', 'Where can I find product options?', 'Open a product page to see the options currently available for that item. Select the option you want before adding it to your cart.', 20, true, true),
  ('save-for-later', 'Can I save a product for later?', 'Use the heart button on a product card or product page to add it to your wishlist on this device.', 30, true, true),
  ('check-cart', 'Can I review my cart before checkout?', 'Yes. Open the cart to review your selected items and quantities before you continue to checkout.', 40, true, true),
  ('check-availability', 'How do I check whether a product is available?', 'The product page shows the currently available options. Availability is checked again when you add an item to your cart.', 50, true, true)
on conflict (slug) do nothing;
