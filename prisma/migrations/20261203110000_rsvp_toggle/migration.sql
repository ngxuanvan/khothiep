-- Additive control; existing invitations continue accepting RSVP when published.
ALTER TABLE "WeddingProject" ADD COLUMN "rsvpEnabled" BOOLEAN NOT NULL DEFAULT true;
