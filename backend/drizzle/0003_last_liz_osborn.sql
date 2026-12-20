CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "balance_movements_account_created_idx" ON "balance_movements" USING btree ("bank_account_id","created_at");--> statement-breakpoint
CREATE INDEX "balance_movements_transaction_idx" ON "balance_movements" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "bank_accounts_bank_name_idx" ON "bank_accounts" USING btree ("bank_name");--> statement-breakpoint
CREATE INDEX "notifications_profile_created_idx" ON "notifications" USING btree ("profile_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_movements_product_idx" ON "stock_movements" USING btree ("product_type","product_id");--> statement-breakpoint
CREATE INDEX "stock_movements_transaction_idx" ON "stock_movements" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "transactions_profile_created_idx" ON "transactions" USING btree ("profile_id","created_at");--> statement-breakpoint
CREATE INDEX "transactions_created_at_idx" ON "transactions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "transactions_status_idx" ON "transactions" USING btree ("status");