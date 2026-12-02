-- This is an empty migration.
-- A submitted result cannot be changed or deleted. Only the decision fields (verification, final outcome, finalization) may change later.
CREATE OR REPLACE FUNCTION forbid_result_tampering() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Match results and evidence cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF TG_TABLE_NAME = 'match_results' THEN
    IF NEW."match_id" IS DISTINCT FROM OLD."match_id" OR NEW."submitted_by" IS DISTINCT FROM OLD."submitted_by"
      OR NEW."declared_outcome" IS DISTINCT FROM OLD."declared_outcome" OR NEW."declared_winner_id" IS DISTINCT FROM OLD."declared_winner_id"
      OR NEW."submitted_at" IS DISTINCT FROM OLD."submitted_at" THEN
      RAISE EXCEPTION 'The submitted result cannot be changed' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Evidence cannot be changed once uploaded' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER "match_results_protect_submission" BEFORE UPDATE OR DELETE ON "match_results" FOR EACH ROW EXECUTE FUNCTION forbid_result_tampering();
CREATE TRIGGER "match_evidence_immutable" BEFORE UPDATE OR DELETE ON "match_evidence" FOR EACH ROW EXECUTE FUNCTION forbid_result_tampering();
