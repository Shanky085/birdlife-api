CREATE TYPE "public"."link_method" AS ENUM('scientific-name', 'person');--> statement-breakpoint
CREATE TYPE "public"."name_list_kind" AS ENUM('versioned', 'earlier');--> statement-breakpoint
CREATE TYPE "public"."taxon_rank" AS ENUM('order', 'family');--> statement-breakpoint
CREATE TABLE "avilist_releases" (
	"version" text PRIMARY KEY NOT NULL,
	"citation" text NOT NULL,
	"doi" text NOT NULL,
	"license" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "avilist_species" (
	"release" text NOT NULL,
	"avibase_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"order" text NOT NULL,
	"family" text NOT NULL,
	"family_english_name" text NOT NULL,
	"scientific_name" text NOT NULL,
	"english_name" text NOT NULL,
	CONSTRAINT "avilist_species_release_avibase_id_pk" PRIMARY KEY("release","avibase_id"),
	CONSTRAINT "avilist_species_release_sequence_unique" UNIQUE("release","sequence")
);
--> statement-breakpoint
CREATE TABLE "earlier_species_links" (
	"list_id" text NOT NULL,
	"scientific_name" text NOT NULL,
	"avibase_id" text NOT NULL,
	"method" "link_method" NOT NULL,
	CONSTRAINT "earlier_species_links_list_id_scientific_name_pk" PRIMARY KEY("list_id","scientific_name")
);
--> statement-breakpoint
CREATE TABLE "name_list_species" (
	"list_id" text NOT NULL,
	"scientific_name" text NOT NULL,
	"name" text NOT NULL,
	"sequence" integer NOT NULL,
	"order" text NOT NULL,
	"family" text NOT NULL,
	"english_name" text,
	"avibase_id" text,
	"note" text,
	CONSTRAINT "name_list_species_list_id_scientific_name_pk" PRIMARY KEY("list_id","scientific_name"),
	CONSTRAINT "name_list_species_listId_avibaseId_unique" UNIQUE("list_id","avibase_id"),
	CONSTRAINT "name_list_species_listId_sequence_unique" UNIQUE("list_id","sequence")
);
--> statement-breakpoint
CREATE TABLE "name_list_taxa" (
	"list_id" text NOT NULL,
	"rank" "taxon_rank" NOT NULL,
	"scientific_name" text NOT NULL,
	"name" text,
	"sequence" integer NOT NULL,
	"order" text,
	CONSTRAINT "name_list_taxa_list_id_rank_scientific_name_pk" PRIMARY KEY("list_id","rank","scientific_name"),
	CONSTRAINT "name_list_taxa_listId_rank_sequence_unique" UNIQUE("list_id","rank","sequence"),
	CONSTRAINT "name_list_taxa_order" CHECK (("name_list_taxa"."rank" = 'family') = ("name_list_taxa"."order" is not null))
);
--> statement-breakpoint
CREATE TABLE "name_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" "name_list_kind" NOT NULL,
	"label" text NOT NULL,
	"major" integer,
	"minor" integer,
	"patch" integer,
	"avilist_version" text,
	"published_on" date,
	"changelog" text,
	"source" text,
	CONSTRAINT "name_lists_major_minor_patch_unique" UNIQUE("major","minor","patch"),
	CONSTRAINT "name_lists_kind" CHECK (("name_lists"."kind" = 'versioned'
          and "name_lists"."avilist_version" is not null
          and "name_lists"."major" is not null and "name_lists"."minor" is not null and "name_lists"."patch" is not null
          and "name_lists"."id" = "name_lists"."major" || '.' || "name_lists"."minor" || '.' || "name_lists"."patch")
        or ("name_lists"."kind" = 'earlier'
          and "name_lists"."avilist_version" is null
          and "name_lists"."major" is null and "name_lists"."minor" is null and "name_lists"."patch" is null))
);
--> statement-breakpoint
ALTER TABLE "avilist_species" ADD CONSTRAINT "avilist_species_release_avilist_releases_version_fk" FOREIGN KEY ("release") REFERENCES "public"."avilist_releases"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "earlier_species_links" ADD CONSTRAINT "earlier_species_links_species_fk" FOREIGN KEY ("list_id","scientific_name") REFERENCES "public"."name_list_species"("list_id","scientific_name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "name_list_species" ADD CONSTRAINT "name_list_species_list_id_name_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."name_lists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "name_list_taxa" ADD CONSTRAINT "name_list_taxa_list_id_name_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."name_lists"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "name_lists" ADD CONSTRAINT "name_lists_avilist_version_avilist_releases_version_fk" FOREIGN KEY ("avilist_version") REFERENCES "public"."avilist_releases"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "earlier_species_links_avibase_id_index" ON "earlier_species_links" USING btree ("avibase_id");--> statement-breakpoint
CREATE INDEX "name_list_species_avibase_id_index" ON "name_list_species" USING btree ("avibase_id");--> statement-breakpoint
CREATE INDEX "name_list_species_list_id_family_sequence_index" ON "name_list_species" USING btree ("list_id","family","sequence");--> statement-breakpoint
CREATE INDEX "name_list_species_list_id_order_sequence_index" ON "name_list_species" USING btree ("list_id","order","sequence");