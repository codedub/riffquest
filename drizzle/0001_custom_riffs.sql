CREATE TABLE "custom_riffs" (
	"id" text PRIMARY KEY NOT NULL,
	"riff" jsonb NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
