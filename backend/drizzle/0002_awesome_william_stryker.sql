ALTER TABLE "balance_movements" ADD COLUMN "transaction_id" integer;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD COLUMN "transaction_id" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "admin_fee" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "stock_product_id" integer;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "stock_product_type" varchar(50);--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "stock_quantity" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "balance_movements" ADD CONSTRAINT "balance_movements_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE no action ON UPDATE no action;