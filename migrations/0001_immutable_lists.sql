-- A published list never changes (ADR 0004 in birdlifenorge/web): its rows can
-- be added, never changed or removed. A correction is a new version.
CREATE FUNCTION refuse_change_to_published_list() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'A published name list never changes: % on % is refused', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER name_lists_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON "name_lists"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_change_to_published_list();
--> statement-breakpoint
CREATE TRIGGER name_list_species_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON "name_list_species"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_change_to_published_list();
--> statement-breakpoint
CREATE TRIGGER name_list_taxa_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON "name_list_taxa"
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_change_to_published_list();
