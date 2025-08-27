-- CreateTable
CREATE TABLE "Bible" (
    "Book" INTEGER NOT NULL,
    "Chapter" INTEGER NOT NULL,
    "Verse" INTEGER NOT NULL,
    "Scripture" TEXT,

    PRIMARY KEY ("Book", "Chapter", "Verse")
);

-- CreateTable
CREATE TABLE "Details" (
    "Description" TEXT,
    "Abbreviation" TEXT NOT NULL PRIMARY KEY,
    "Comments" TEXT,
    "Version" INTEGER,
    "Font" TEXT,
    "RightToLeft" BOOLEAN DEFAULT true,
    "OT" BOOLEAN DEFAULT true,
    "NT" BOOLEAN DEFAULT true,
    "Apocrypha" BOOLEAN DEFAULT true,
    "Strong" BOOLEAN DEFAULT true
);

