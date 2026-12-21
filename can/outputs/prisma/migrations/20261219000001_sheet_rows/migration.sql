CREATE SEQUENCE "Submission_sheetRow_seq" START 2;
ALTER TABLE "Submission" ADD COLUMN "sheetRow" INTEGER NOT NULL DEFAULT nextval('"Submission_sheetRow_seq"');
ALTER SEQUENCE "Submission_sheetRow_seq" OWNED BY "Submission"."sheetRow";
CREATE UNIQUE INDEX "Submission_sheetRow_key" ON "Submission"("sheetRow");
