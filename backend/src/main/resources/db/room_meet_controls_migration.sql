-- Reference migration for Google Meet-style room controls:
-- Adds CO_HOST role and PENDING / REJECTED statuses if DB CHECK constraints exist on room_participants.
-- No new columns are required.

DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    FOR constraint_record IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'room_participants'::regclass
          AND contype = 'c'
          AND (
              pg_get_constraintdef(oid) ILIKE '%role%'
              OR pg_get_constraintdef(oid) ILIKE '%status%'
          )
    LOOP
        EXECUTE format('ALTER TABLE room_participants DROP CONSTRAINT IF EXISTS %I', constraint_record.conname);
    END LOOP;
END $$;

ALTER TABLE room_participants
    ADD CONSTRAINT chk_room_participants_role
    CHECK (role IN ('HOST', 'CO_HOST', 'CAPTAIN', 'MEMBER'));

ALTER TABLE room_participants
    ADD CONSTRAINT chk_room_participants_status
    CHECK (status IN ('PENDING', 'JOINED', 'REJECTED', 'LEFT', 'KICKED'));
