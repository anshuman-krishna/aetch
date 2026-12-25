-- when somebody last got a letter about this thread, so a chat does not become a letter per line
ALTER TABLE "ConversationMember" ADD COLUMN "toldAt" TIMESTAMP(3);
