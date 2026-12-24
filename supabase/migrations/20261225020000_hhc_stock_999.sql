-- Set the active HHC catalog to the requested stock quantity.
-- The three excluded red products remain archived.
begin;
update public.product_variants v
set inventory_mode = 'tracked',
    stock_quantity = 999,
    availability_status = 'available',
    availability_checked_at = now()
from public.products p
where p.id = v.product_id
  and p.status = 'active'
  and (v.inventory_mode, v.stock_quantity, v.availability_status)
      is distinct from ('tracked', 999, 'available');
commit;

