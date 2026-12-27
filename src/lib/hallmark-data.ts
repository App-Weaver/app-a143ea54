import { REAL_HALLMARK_MOVIES, type RealMovie } from "./hallmark-movies";

export { REAL_HALLMARK_MOVIES, type RealMovie };

export const ADDITIONAL_REAL_HALLMARK_TITLES: string[] = [
  "A Christmas Detour",
  "A Cookie Cutter Christmas",
  "One Royal Holiday",
  "The Christmas Train",
  "Christmas with Holly",
  "Let It Snow",
  "A Boyfriend for Christmas",
  "The Christmas Cottage",
  "Christmas Getaway",
  "A Gift to Remember",
  "Small Town Christmas",
  "A Veteran's Christmas",
  "Christmas at Pemberley Manor",
  "The Christmas Club",
  "A Christmas Love Story",
  "Good Morning Christmas!",
  "Cranberry Christmas",
  "The Christmas House",
  "Christmas in Vienna",
  "A Sugar & Spice Holiday",
  "The Christmas Contest",
  "Sister Swap: A Hometown Holiday",
  "Christmas at Castle Hart",
  "A Royal Queens Christmas",
  "A Kismet Christmas",
  "Haul Out the Holly: Lit Up",
  "Round and Round",
  "Holiday Road",
  "Our Holiday Story",
  "The Santa Class",
  "Private Princess Christmas",
  "Following Yonder Star",
  "Deck the Halls on Cherry Lane",
  "Christmas in Tahoe",
  "A Christmas Melody",
  "Northpole",
  "A Princess for Christmas",
  "The Christmas Ornament",
  "Hitched for the Holidays",
  "A Bride for Christmas",
  "A Christmas Wish",
  "Fir Crazy",
  "Help for the Holidays",
  "Matchmaker Santa",
  "A Snow Globe Christmas",
  "Finding Father Christmas",
  "Engaging Father Christmas",
  "Marrying Father Christmas",
  "Christmas Connection",
  "Miss Christmas",
  "Royal New Year's Eve",
  "A Gingerbread Romance",
  "Christmas Joy",
  "Christmas Made to Order",
  "A Midnight Kiss",
  "Jingle Around the Clock",
  "Hope at Christmas",
  "A Christmas in Tennessee",
  "Sense, Sensibility & Snowmen",
  "A Christmas Miracle",
  "A Blue Ridge Mountain Christmas",
  "Holiday for Heroes",
  "Merry & Bright",
  "Christmas Scavenger Hunt",
  "The Christmas Bow",
  "One December Night",
  "Boyfriends of Christmas Past",
  "A Christmas Treasure",
  "Open by Christmas",
  "Nantucket Noel",
  "The Christmas Promise",
  "Time for Them to Come Home for Christmas",
  "Gingerbread Miracle",
  "Time for Us to Come Home for Christmas",
  "Christmas CEO",
  "Making Spirits Bright",
  "A Royal Christmas Crush",
  "A Royal Corgi Christmas",
  "Inventing the Christmas Prince",
  "Lights, Camera, Christmas!",
  "All Saints Christmas",
  "We Wish You a Married Christmas",
  "When I Think of Christmas",
  "A Big Fat Family Christmas",
  "Undercover Holiday",
  "The Most Colorful Time of the Year",
  "Christmas Class Reunion",
  "The Holiday Sitter",
  "Holiday Heritage",
  "'Twas the Night Before Christmas",
  "Hanukkah on Rye",
  "Letters to Santa",
  "Christmas Island",
  "A World Record Christmas",
  "A Not So Royal Christmas",
  "Christmas with a Kiss",
  "Sealed with a List",
  "Friends & Family Christmas",
  "Miracle in Bethlehem, PA",
  "'Twas the Text Before Christmas",
  "Holiday Crashers",
  "Scouting for Christmas",
  "The Christmas Charade",
  "A Reason for the Season",
  "Christmas with the Singhs",
  "Jingle Bell Run",
  "Confessions of a Christmas Letter",
  "Christmas on Call",
  "A Novel Noel",
  "Christmas Under the Lights",
  "A '90s Christmas",
  "Believe in Christmas",
  "Leah's Perfect Gift",
  "Hanukkah on the Rocks",
  "Happy Howlidays",
  "Trading Up Christmas",
  "A Christmas Less Traveled",
  "Single on the 25th",
  "The Christmas Note",
  "The Christmas Secret",
  "A Christmas to Remember",
  "December Bride",
  "Every Christmas Has a Story",
  "A Heavenly Christmas",
  "Looks Like Christmas",
  "Love You Like Christmas",
  "Sleigh Bells Ring",
  "Sound of Christmas",
  "Wish for Christmas",
  "Enchanted Christmas",
  "Gift of Peace",
  "Magical Christmas Ornaments",
  "Miss Me This Christmas",
  "Sharing Christmas",
  "Switched at Christmas",
  "With Love, Christmas",
  "Christmas at Holly Lodge",
  "Christmas Encore",
  "Christmas Festival of Ice",
  "Christmas in Angel Falls",
  "Christmas in the Air",
  "A Joyous Christmas",
  "The Mistletoe Inn",
  "Rocky Mountain Christmas",
  "The Sweetest Heart",
  "Welcome to Christmas",
  "Christmas at the Palace",
  "Christmas Everlasting",
  "Christmas on Honeysuckle Lane",
  "Homegrown Christmas",
  "It's Beginning to Look a Lot Like Christmas",
  "A Majestic Christmas",
  "Northern Lights of Christmas",
  "Return to Christmas Creek",
  "A Christmas Duet",
  "Christmas at the Plaza",
  "Christmas in Montana",
  "Christmas in Rome",
  "Christmas Under the Stars",
  "Christmas Wishes & Mistletoe Kisses",
  "Holiday Hearts",
  "A Homecoming for the Holidays",
  "Merry & Bright",
  "Nostalgic Christmas",
  "Our Christmas Love Song",
  "A Christmas Carousel",
  "A Christmas Tree Grows in Colorado",
  "Christmas by Starlight",
  "Christmas Comes Twice",
  "Christmas in Evergreen: Bells Are Ringing",
  "Christmas She Wrote",
  "Christmas with the Darlings",
  "Cross Country Christmas",
  "Deliver by Christmas",
  "Heart of the Holidays",
  "Holly & Ivy",
  "Jingle Bell Bride",
  "Love, Lights, Hanukkah!",
  "Meet Me at Christmas",
  "A Timeless Christmas",
  "Unlocking Christmas",
  "The Christmas Ring",
  "A Glenbrooke Christmas",
  "A Godwink Christmas",
  "A Little Christmas Charm",
  "Swept Up by Christmas",
  "Time for You to Come Home for Christmas",
  "The Angel Tree",
  "One Winter Weekend",
];

export function normalizeMovieTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[\u2018\u2019'`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingArticle(normalized: string): string {
  return normalized.replace(/^(a|an|the)\s+/, "");
}

const REAL_TITLE_LOOKUP = (() => {
  const exact = new Map<string, string>();
  const withoutArticle = new Map<string, string>();
  const allTitles = [
    ...REAL_HALLMARK_MOVIES.map((m) => m.title),
    ...ADDITIONAL_REAL_HALLMARK_TITLES,
  ];

  for (const title of allTitles) {
    const norm = normalizeMovieTitle(title);
    if (!norm) continue;
    if (!exact.has(norm)) exact.set(norm, title);
    const bare = stripLeadingArticle(norm);
    if (bare.length >= 6 && !withoutArticle.has(bare)) {
      withoutArticle.set(bare, title);
    }
  }

  return { exact, withoutArticle };
})();

export function findMatchingRealTitle(candidate: string): { title: string } | null {
  const norm = normalizeMovieTitle(candidate);
  if (norm.length < 3) return null;

  const exactMatch = REAL_TITLE_LOOKUP.exact.get(norm);
  if (exactMatch) return { title: exactMatch };

  const bare = stripLeadingArticle(norm);
  if (bare.length >= 6) {
    const bareMatch = REAL_TITLE_LOOKUP.withoutArticle.get(bare);
    if (bareMatch) return { title: bareMatch };
  }

  return null;
}

export const BOT_FAKE_TITLES: string[] = [
  "A Maple Syrup Prince for Christmas",
  "Mistletoe Over the Bakery",
  "Snowed In with the Tree Farm Heir",
  "Twelve Lattes of Christmas",
  "A Flannel Shirt Christmas",
  "Tinsel, Timber & True Love",
  "Christmas at the Gingerbread Inn",
  "The Nutcracker's Secret Fiancé",
  "Holly, Jolly & Home by Nine",
  "A Snow Globe Engagement",
  "Cupid's Cocoa Cottage",
  "Sleigh Bells at the Cider Mill",
  "Pinecone Lodge Christmas",
  "A Cardigan Kind of Christmas",
  "The Reindeer Wrangler's Wish",
  "Cinnamon Roll Christmas",
  "Snowflakes on Sycamore Street",
  "A Chalet for Two at Christmas",
  "The Peppermint Proposal",
  "Carols at Cranberry Creek",
  "Love, Actually in Vermont",
  "The Ornament Collector's Heart",
  "Christmas by the Covered Bridge",
  "A Sweater Weather Romance",
];

export const TROPE_PROMPTS: string[] = [
  "Big-city lawyer + small-town bakery",
  "Secret royal prince + snowy Vermont inn",
  "Rival tree farms + Christmas Eve blizzard",
  "Workaholic architect + heirloom gingerbread shop",
  "Single dad widower + magic snow globe",
  "Food critic + stubborn hot cocoa champion",
  "Fake fiancé + overeager hometown festival",
  "Runaway bride + cozy mountain ski lodge",
  "Time-traveling caroler + vintage bookstore",
  "Retired Santa + mismatched golden retrievers",
];

export const BOT_PERSONAS = [
  { name: "Holly", avatar: "star" },
  { name: "Nick", avatar: "tree" },
  { name: "Clara", avatar: "gift" },
  { name: "Rudy", avatar: "bell" },
  { name: "Noel", avatar: "snowflake" },
  { name: "Eve", avatar: "cocoa" },
] as const;

export const AVATAR_IDS = [
  "tree",
  "star",
  "gift",
  "bell",
  "snowflake",
  "cocoa",
  "mitten",
  "candy",
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export type ProducerRank = {
  id: string;
  title: string;
  minPoints: number;
  tagline: string;
};

export const PRODUCER_RANKS: ProducerRank[] = [
  { id: "extra", title: "Snowy Town Extra", minPoints: 0, tagline: "Just arrived from the big city" },
  { id: "cocoa", title: "Cocoa Stand Intern", minPoints: 200, tagline: "Mastering the flannel wardrobe" },
  { id: "sleuth", title: "Hallmark Sleuth", minPoints: 600, tagline: "Spots a fake prince in seconds" },
  { id: "writer", title: "Holiday Screenwriter", minPoints: 1200, tagline: "Writes snow-globe twists effortlessly" },
  { id: "director", title: "Mistletoe Director", minPoints: 2200, tagline: "Commands every snowy third act" },
  { id: "mogul", title: "Countdown Mogul", minPoints: 3500, tagline: "Greenlights 40 movies every November" },
  { id: "legend", title: "North Pole Executive", minPoints: 5500, tagline: "Ultimate master of festive fakery" },
];

export function getRankProgress(totalPoints: number) {
  let current = PRODUCER_RANKS[0];
  let next: ProducerRank | null = PRODUCER_RANKS[1] ?? null;

  for (let i = 0; i < PRODUCER_RANKS.length; i++) {
    if (totalPoints >= PRODUCER_RANKS[i].minPoints) {
      current = PRODUCER_RANKS[i];
      next = PRODUCER_RANKS[i + 1] ?? null;
    }
  }

  const pct = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((totalPoints - current.minPoints) / (next.minPoints - current.minPoints)) * 100),
        ),
      )
    : 100;

  return { current, next, pct, pointsToNext: next ? Math.max(0, next.minPoints - totalPoints) : 0 };
}
