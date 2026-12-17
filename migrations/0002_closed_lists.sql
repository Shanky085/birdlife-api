-- A published list takes no more rows: a species, an order or a family is
-- added only in the transaction that creates its list. A row's xmin is the
-- transaction that wrote it.
CREATE FUNCTION refuse_row_in_published_list() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT FROM added
    JOIN name_lists ON name_lists.id = added.list_id
    WHERE name_lists.xmin <> pg_current_xact_id()::xid
  ) THEN
    RAISE EXCEPTION 'A published name list never changes: INSERT on % is refused', TG_TABLE_NAME
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER name_list_species_closed AFTER INSERT ON "name_list_species"
  REFERENCING NEW TABLE AS added
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_row_in_published_list();
--> statement-breakpoint
CREATE TRIGGER name_list_taxa_closed AFTER INSERT ON "name_list_taxa"
  REFERENCING NEW TABLE AS added
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_row_in_published_list();
