export type RealMovie = {
  title: string;
  year: number;
};

export const REAL_HALLMARK_MOVIES: RealMovie[] = [
  { title: "A Crown for Christmas", year: 2015 },
  { title: "The Nine Lives of Christmas", year: 2014 },
  { title: "Switched for Christmas", year: 2017 },
  { title: "A Royal Christmas", year: 2014 },
  { title: "Christmas Under Wraps", year: 2014 },
  { title: "The Most Wonderful Time of the Year", year: 2008 },
  { title: "A Biltmore Christmas", year: 2023 },
  { title: "Three Wise Men and a Baby", year: 2022 },
  { title: "Haul Out the Holly", year: 2022 },
  { title: "A Shoe Addict's Christmas", year: 2018 },
  { title: "Check Inn to Christmas", year: 2019 },
  { title: "Write Before Christmas", year: 2019 },
  { title: "Picture a Perfect Christmas", year: 2019 },
  { title: "Christmas at Dollywood", year: 2019 },
  { title: "The Christmas Card", year: 2006 },
  { title: "A Very Merry Mix-Up", year: 2013 },
  { title: "Snow Bride", year: 2013 },
  { title: "Window Wonderland", year: 2013 },
  { title: "Broadcasting Christmas", year: 2016 },
  { title: "My Christmas Love", year: 2016 },
  { title: "Journey Back to Christmas", year: 2016 },
  { title: "The Mistletoe Promise", year: 2016 },
  { title: "Finding Santa", year: 2017 },
  { title: "Coming Home for Christmas", year: 2017 },
  { title: "The Sweetest Christmas", year: 2017 },
  { title: "Christmas Next Door", year: 2017 },
  { title: "A December Bride", year: 2016 },
  { title: "Reunited at Christmas", year: 2018 },
  { title: "Road to Christmas", year: 2018 },
  { title: "Pride, Prejudice and Mistletoe", year: 2018 },
  { title: "Christmas at Graceland", year: 2018 },
  { title: "Mingle All the Way", year: 2018 },
  { title: "Entertaining Christmas", year: 2018 },
  { title: "It's Christmas, Eve", year: 2018 },
  { title: "Christmas in Evergreen", year: 2017 },
  { title: "Christmas in Rome", year: 2019 },
  { title: "Christmas Town", year: 2019 },
  { title: "A Christmas Duet", year: 2019 },
  { title: "Double Holiday", year: 2019 },
  { title: "A Cheerful Christmas", year: 2019 },
  { title: "Two Turtle Doves", year: 2019 },
  { title: "Holiday Date", year: 2019 },
  { title: "Chateau Christmas", year: 2020 },
  { title: "On the 12th Date of Christmas", year: 2020 },
  { title: "Never Kiss a Man in a Christmas Sweater", year: 2020 },
  { title: "A Timeless Christmas", year: 2020 },
  { title: "Christmas by Starlight", year: 2020 },
  { title: "Five Star Christmas", year: 2020 },
  { title: "Christmas Waltz", year: 2020 },
  { title: "If I Only Had Christmas", year: 2020 },
  { title: "A Nashville Christmas Carol", year: 2020 },
  { title: "The Santa Stakeout", year: 2021 },
  { title: "Coyote Creek Christmas", year: 2021 },
  { title: "Next Stop, Christmas", year: 2021 },
  { title: "An Unexpected Christmas", year: 2021 },
  { title: "A Dickens of a Holiday!", year: 2021 },
  { title: "The Nine Kittens of Christmas", year: 2021 },
  { title: "A Christmas Together with You", year: 2021 },
  { title: "Ghosts of Christmas Always", year: 2022 },
  { title: "Noel Next Door", year: 2022 },
  { title: "A Cozy Christmas Inn", year: 2022 },
  { title: "Jolly Good Christmas", year: 2022 },
  { title: "In Merry Measure", year: 2022 },
  { title: "A Holiday Spectacular", year: 2022 },
  { title: "A Fabled Holiday", year: 2022 },
  { title: "A Heidelberg Holiday", year: 2023 },
  { title: "Where Are You, Christmas?", year: 2023 },
  { title: "Catch Me If You Claus", year: 2023 },
  { title: "The Santa Summit", year: 2023 },
  { title: "A Merry Scottish Christmas", year: 2023 },
  { title: "Holiday Hotline", year: 2023 },
  { title: "Christmas on Cherry Lane", year: 2023 },
  { title: "Magic in Mistletoe", year: 2023 },
  { title: "Holiday Touchdown: A Chiefs Love Story", year: 2024 },
  { title: "The Christmas Quest", year: 2024 },
  { title: "Santa Tell Me", year: 2024 },
  { title: "Trivia at St. Nick's", year: 2024 },
  { title: "A Carol for Two", year: 2024 },
  { title: "Three Wiser Men and a Boy", year: 2024 },
  { title: "Sugarplummed", year: 2024 },
  { title: "Deck the Walls", year: 2024 },
  { title: "The Finnish Line", year: 2024 },
  { title: "My Southern Family Christmas", year: 2022 },
  { title: "Time for Me to Come Home for Christmas", year: 2018 },
  { title: "A Kiss Before Christmas", year: 2021 },
  { title: "Christmas in Homestead", year: 2016 },
];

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
