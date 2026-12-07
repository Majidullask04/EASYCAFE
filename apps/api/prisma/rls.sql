-- Defence in depth: PostgreSQL Row Level Security for EasyCafe.
--
-- The API always filters by the tenant in the verified JWT. Applying this script
-- adds a second wall: even a hand-written query without a tenant filter returns
-- nothing once the session variable is set.
--
-- Apply after `prisma migrate deploy`:
--   psql "$DATABASE_URL" -f prisma/rls.sql
--
-- Then make the API set the tenant for each connection (Prisma middleware or a
-- pooled `SET app.tenant_id`), e.g.:
--   await prisma.$executeRawUnsafe(`SET app.tenant_id = '${tenantId}'`)

BEGIN;

CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.tenant_id', true), '')
$$;

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'Settings', 'User', 'Category', 'MenuItem', 'Ingredient', 'StockLog',
    'Table', 'Customer', 'Order', 'Payment', 'RefreshToken'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', target);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', target);
  END LOOP;
END $$;

-- Simple tenant-owned tables.
DROP POLICY IF EXISTS tenant_isolation ON "Settings";
CREATE POLICY tenant_isolation ON "Settings"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "User";
CREATE POLICY tenant_isolation ON "User"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Category";
CREATE POLICY tenant_isolation ON "Category"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "MenuItem";
CREATE POLICY tenant_isolation ON "MenuItem"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Ingredient";
CREATE POLICY tenant_isolation ON "Ingredient"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "StockLog";
CREATE POLICY tenant_isolation ON "StockLog"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Table";
CREATE POLICY tenant_isolation ON "Table"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Customer";
CREATE POLICY tenant_isolation ON "Customer"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Order";
CREATE POLICY tenant_isolation ON "Order"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

DROP POLICY IF EXISTS tenant_isolation ON "Payment";
CREATE POLICY tenant_isolation ON "Payment"
  USING ("tenantId" = current_tenant_id())
  WITH CHECK ("tenantId" = current_tenant_id());

-- Child tables inherit the tenant through their parent row.
DROP POLICY IF EXISTS tenant_isolation ON "RefreshToken";
CREATE POLICY tenant_isolation ON "RefreshToken"
  USING (EXISTS (
    SELECT 1 FROM "User" u WHERE u.id = "RefreshToken"."userId" AND u."tenantId" = current_tenant_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM "User" u WHERE u.id = "RefreshToken"."userId" AND u."tenantId" = current_tenant_id()
  ));

-- Prisma connects as the table owner; FORCE above makes RLS apply to it too.
-- The migration/seed role (superuser) should bypass RLS for administrative work:
ALTER TABLE "Settings" NO FORCE ROW LEVEL SECURITY;

COMMIT;
