CREATE FUNCTION queue_registration_email() RETURNS trigger AS $$
BEGIN
  INSERT INTO "BackgroundJob" ("id", "type", "payload", "updatedAt")
  VALUES (gen_random_uuid()::text, 'EMAIL',
    jsonb_build_object('userId', NEW."id", 'template', 'registration'), CURRENT_TIMESTAMP);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_registration_email
AFTER INSERT ON "User"
FOR EACH ROW EXECUTE FUNCTION queue_registration_email();
