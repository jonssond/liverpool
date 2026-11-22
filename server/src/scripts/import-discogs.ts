/**
 * Script para importar catálogo de discos de vinil da API Discogs.
 * Uso: npx ts-node src/scripts/import-discogs.ts <DISCOGS_TOKEN>
 * Resultado: server/data/catalog.json
 *
 * Nota: Requer token gratuito do Discogs (gerar em discogs.com/settings/developers).
 * Rate limit: 60 req/min com token, 25 req/min sem.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface DiscogsRelease {
  id: number;
  title: string;
  artists?: Array<{ name: string }>;
  year?: string | number;
  genre?: string[];
  genres?: string[];
  style?: string[];
  styles?: string[];
  thumb?: string;
  cover_image?: string;
  rating?: number;
  ratings_count?: number;
}

interface VinylEntry {
  id: string;
  title: string;
  artist: string;
  year: number;
  genre: string;
  styles: string[];
  coverUrl: string;
  price: number;
  stock: number;
  discogsId: string;
}

// Discos MAIS FAMOSOS de cada gênero (hardcoded - chega de API aleatória!)
const ICONIC_ALBUMS_BY_GENRE: Record<string, Array<{ title: string; artist: string; year: number }>> = {
  Rock: [
    { title: "The Dark Side of the Moon", artist: "Pink Floyd", year: 1973 },
    { title: "The Wall", artist: "Pink Floyd", year: 1979 },
    { title: "Abbey Road", artist: "The Beatles", year: 1969 },
    { title: "Sgt. Pepper's Lonely Hearts Club Band", artist: "The Beatles", year: 1967 },
    { title: "The White Album", artist: "The Beatles", year: 1968 },
    { title: "Led Zeppelin IV", artist: "Led Zeppelin", year: 1971 },
    { title: "Physical Graffiti", artist: "Led Zeppelin", year: 1975 },
    { title: "Ziggy Stardust and the Spiders from Mars", artist: "David Bowie", year: 1972 },
    { title: "Exile on Main St.", artist: "The Rolling Stones", year: 1972 },
    { title: "Let It Bleed", artist: "The Rolling Stones", year: 1969 },
    { title: "A Night at the Opera", artist: "Queen", year: 1975 },
    { title: "Back in Black", artist: "AC/DC", year: 1980 },
    { title: "Master of Puppets", artist: "Metallica", year: 1986 },
    { title: "The Joshua Tree", artist: "U2", year: 1987 },
    { title: "Born to Run", artist: "Bruce Springsteen", year: 1975 },
    { title: "Rumours", artist: "Fleetwood Mac", year: 1977 },
    { title: "Hotel California", artist: "Eagles", year: 1976 },
    { title: "Boston", artist: "Boston", year: 1976 },
    { title: "Appetite for Destruction", artist: "Guns N' Roses", year: 1987 },
    { title: "Nevermind", artist: "Nirvana", year: 1991 },
    { title: "OK Computer", artist: "Radiohead", year: 1997 },
    { title: "The Bends", artist: "Radiohead", year: 1995 },
    { title: "Definitely Maybe", artist: "Oasis", year: 1994 },
    { title: "What's the Story Morning Glory?", artist: "Oasis", year: 1995 },
    { title: "Blonde on Blonde", artist: "Bob Dylan", year: 1966 },
    { title: "Highway 61 Revisited", artist: "Bob Dylan", year: 1965 },
    { title: "The Velvet Underground & Nico", artist: "The Velvet Underground", year: 1967 },
    { title: "Plastic Ono Band", artist: "John Lennon", year: 1970 },
    { title: "Court and Spark", artist: "Joni Mitchell", year: 1974 },
    { title: "Harvest", artist: "Neil Young", year: 1972 },
  ],
  Jazz: [
    { title: "Kind of Blue", artist: "Miles Davis", year: 1959 },
    { title: "Sketches of Spain", artist: "Miles Davis", year: 1960 },
    { title: "A Love Supreme", artist: "John Coltrane", year: 1964 },
    { title: "My Favorite Things", artist: "John Coltrane", year: 1960 },
    { title: "Giant Steps", artist: "John Coltrane", year: 1960 },
    { title: "Moanin'", artist: "Art Blakey", year: 1958 },
    { title: "Getz/Gilberto", artist: "Stan Getz & João Gilberto", year: 1964 },
    { title: "Taking Five", artist: "The Dave Brubeck Quartet", year: 1959 },
    { title: "Chet Baker Sings", artist: "Chet Baker", year: 1954 },
    { title: "Ballads", artist: "John Coltrane", year: 1962 },
    { title: "Impressions", artist: "John Coltrane", year: 1963 },
    { title: "The In Crowd", artist: "Ramsey Lewis Trio", year: 1965 },
    { title: "Maiden Voyage", artist: "Herbie Hancock", year: 1965 },
    { title: "Milt Jackson and Thelonious Monk", artist: "Thelonious Monk", year: 1957 },
    { title: "Lil' Darling", artist: "Oscar Peterson Trio", year: 1957 },
    { title: "Saxo Colore", artist: "Stan Getz", year: 1956 },
    { title: "Phineas Newborn Jr", artist: "Phineas Newborn", year: 1956 },
    { title: "Red", artist: "Wes Montgomery", year: 1964 },
    { title: "Full House", artist: "Wes Montgomery", year: 1962 },
    { title: "Footprints", artist: "Bill Evans", year: 1966 },
    { title: "Sunday at the Village Vanguard", artist: "Bill Evans", year: 1961 },
    { title: "Cannonball Adderley Quintet in San Francisco", artist: "Cannonball Adderley", year: 1959 },
    { title: "Somethin' Else", artist: "Cannonball Adderley", year: 1958 },
    { title: "Morgan", artist: "Lee Morgan", year: 1965 },
    { title: "The Sidewinder", artist: "Lee Morgan", year: 1963 },
    { title: "Wayne's Blues", artist: "Wayne Shorter", year: 1960 },
    { title: "Night Dreamer", artist: "Wayne Shorter", year: 1964 },
    { title: "Incognito", artist: "Roy Haynes", year: 1966 },
    { title: "Freedom Jazz Dance", artist: "Ornette Coleman", year: 1965 },
    { title: "The Shape of Jazz to Come", artist: "Ornette Coleman", year: 1959 },
  ],
  Pop: [
    { title: "Thriller", artist: "Michael Jackson", year: 1982 },
    { title: "Bad", artist: "Michael Jackson", year: 1987 },
    { title: "Purple Rain", artist: "Prince", year: 1984 },
    { title: "Sign O' the Times", artist: "Prince", year: 1987 },
    { title: "Like a Virgin", artist: "Madonna", year: 1984 },
    { title: "Like a Prayer", artist: "Madonna", year: 1989 },
    { title: "Ziggy Stardust and the Spiders from Mars", artist: "David Bowie", year: 1972 },
    { title: "Let It Be", artist: "The Beatles", year: 1970 },
    { title: "Goodbye Yellow Brick Road", artist: "Elton John", year: 1973 },
    { title: "Innervisions", artist: "Stevie Wonder", year: 1973 },
    { title: "Songs in the Key of Life", artist: "Stevie Wonder", year: 1976 },
    { title: "Blonde", artist: "Frank Ocean", year: 2016 },
    { title: "Take Me Home", artist: "One Direction", year: 2012 },
    { title: "25", artist: "Adele", year: 2015 },
    { title: "1989", artist: "Taylor Swift", year: 2014 },
    { title: "CTRL", artist: "SZA", year: 2017 },
    { title: "Lemonade", artist: "Beyoncé", year: 2016 },
    { title: "ANTI", artist: "Rihanna", year: 2016 },
    { title: "Teenage Dream", artist: "Katy Perry", year: 2010 },
    { title: "Loud", artist: "Rihanna", year: 2010 },
    { title: "Kaleidoscope", artist: "Kelis", year: 1999 },
    { title: "All the Way... A Collection", artist: "Usher", year: 2000 },
    { title: "The Fame", artist: "Lady Gaga", year: 2008 },
    { title: "Born This Way", artist: "Lady Gaga", year: 2011 },
    { title: "Dua Lipa", artist: "Dua Lipa", year: 2017 },
    { title: "Future Nostalgia", artist: "Dua Lipa", year: 2020 },
    { title: "Renaissance", artist: "Beyoncé", year: 2022 },
    { title: "Midnights", artist: "Taylor Swift", year: 2022 },
    { title: "Lover", artist: "Taylor Swift", year: 2019 },
    { title: "folklore", artist: "Taylor Swift", year: 2020 },
  ],
  Electronic: [
    { title: "Oxygène", artist: "Jean-Michel Jarre", year: 1976 },
    { title: "Équinoxe", artist: "Jean-Michel Jarre", year: 1978 },
    { title: "Autobahn", artist: "Kraftwerk", year: 1974 },
    { title: "The Robots", artist: "Kraftwerk", year: 1978 },
    { title: "Discovery", artist: "Daft Punk", year: 2001 },
    { title: "Homework", artist: "Daft Punk", year: 1997 },
    { title: "Music Has the Right to Children", artist: "Boards of Canada", year: 1998 },
    { title: "Geogaddi", artist: "Boards of Canada", year: 2002 },
    { title: "Selected Ambient Works 85-92", artist: "Aphex Twin", year: 1992 },
    { title: "Windowlicker", artist: "Aphex Twin", year: 1999 },
    { title: "Fatboy Slim Presents Halfway Between the Gutter and the Stars", artist: "Fatboy Slim", year: 1996 },
    { title: "You've Come a Long Way, Baby", artist: "Fatboy Slim", year: 1998 },
    { title: "Common as Light and Love Are Red All Over", artist: "Thom Yorke", year: 2006 },
    { title: "Simulacra", artist: "Jon Hopkins", year: 2010 },
    { title: "Immunity", artist: "Clairo", year: 2017 },
    { title: "Chrono Cross", artist: "Yasunori Mitsuda", year: 1999 },
    { title: "Gouryella", artist: "Gouryella", year: 1998 },
    { title: "Porcupine Tree: Fear of a Blank Planet", artist: "Porcupine Tree", year: 2007 },
    { title: "The Downward Spiral", artist: "Nine Inch Nails", year: 1994 },
    { title: "Pretty Hate Machine", artist: "Nine Inch Nails", year: 1989 },
    { title: "Vespertine", artist: "Björk", year: 2001 },
    { title: "Homogenic", artist: "Björk", year: 1997 },
    { title: "MAGDALENA", artist: "Grimes", year: 2012 },
    { title: "Art Angels", artist: "Grimes", year: 2015 },
    { title: "Overgrown", artist: "James Blake", year: 2013 },
    { title: "Enfilade", artist: "Jon Hopkins & Emeralds", year: 2015 },
    { title: "Adventure", artist: "Madeon", year: 2015 },
    { title: "Hotel", artist: "Moby", year: 2005 },
    { title: "Play", artist: "Moby", year: 1999 },
    { title: "Essential Duran Duran", artist: "Duran Duran", year: 2010 },
  ],
  Classical: [
    { title: "Eine kleine Nachtmusik", artist: "Wolfgang Amadeus Mozart", year: 1787 },
    { title: "Piano Concerto No. 21", artist: "Wolfgang Amadeus Mozart", year: 1785 },
    { title: "Symphony No. 9", artist: "Ludwig van Beethoven", year: 1824 },
    { title: "Symphony No. 5", artist: "Ludwig van Beethoven", year: 1808 },
    { title: "The Art of Fugue", artist: "Johann Sebastian Bach", year: 1748 },
    { title: "Brandenburg Concertos", artist: "Johann Sebastian Bach", year: 1721 },
    { title: "Nocturnes", artist: "Frédéric Chopin", year: 1832 },
    { title: "Ballade No. 1 in G Minor", artist: "Frédéric Chopin", year: 1835 },
    { title: "Swan Lake", artist: "Pyotr Ilyich Tchaikovsky", year: 1876 },
    { title: "The Nutcracker", artist: "Pyotr Ilyich Tchaikovsky", year: 1892 },
    { title: "The Rite of Spring", artist: "Igor Stravinsky", year: 1913 },
    { title: "Firebird Suite", artist: "Igor Stravinsky", year: 1910 },
    { title: "Rhapsody in Blue", artist: "George Gershwin", year: 1924 },
    { title: "An American in Paris", artist: "George Gershwin", year: 1928 },
    { title: "Clair de Lune", artist: "Claude Debussy", year: 1890 },
    { title: "La Mer", artist: "Claude Debussy", year: 1905 },
    { title: "Boléro", artist: "Maurice Ravel", year: 1928 },
    { title: "Daphnis et Chloé", artist: "Maurice Ravel", year: 1912 },
    { title: "The Four Seasons", artist: "Antonio Vivaldi", year: 1725 },
    { title: "Gloria", artist: "Antonio Vivaldi", year: 1715 },
    { title: "Moonlight Sonata", artist: "Ludwig van Beethoven", year: 1801 },
    { title: "Für Elise", artist: "Ludwig van Beethoven", year: 1810 },
    { title: "Scheherazade", artist: "Nikolai Rimsky-Korsakov", year: 1888 },
    { title: "Funeral March of a Marionette", artist: "Charles Gounod", year: 1872 },
    { title: "The Planets", artist: "Gustav Holst", year: 1916 },
    { title: "Carmina Burana", artist: "Carl Orff", year: 1936 },
    { title: "Lux Aurumque", artist: "Eric Whitacre", year: 2000 },
    { title: "Miserere Mei, Deus", artist: "Gregorio Allegri", year: 1638 },
    { title: "Messiah", artist: "Georg Friedrich Händel", year: 1741 },
    { title: "Water Music", artist: "Georg Friedrich Händel", year: 1717 },
  ],
  "Funk / Soul": [
    { title: "Live at the Apollo", artist: "James Brown", year: 1962 },
    { title: "Sex Machine", artist: "James Brown", year: 1970 },
    { title: "I Never Loved a Man the Way I Love You", artist: "Aretha Franklin", year: 1967 },
    { title: "Lady Soul", artist: "Aretha Franklin", year: 1968 },
    { title: "Curtis", artist: "Curtis Mayfield", year: 1970 },
    { title: "Pusherman", artist: "Curtis Mayfield", year: 1973 },
    { title: "Let's Stay Together", artist: "Al Green", year: 1971 },
    { title: "Call Me", artist: "Al Green", year: 1973 },
    { title: "What's Going On", artist: "Marvin Gaye", year: 1971 },
    { title: "Let's Get It On", artist: "Marvin Gaye", year: 1973 },
    { title: "Innervisions", artist: "Stevie Wonder", year: 1973 },
    { title: "Songs in the Key of Life", artist: "Stevie Wonder", year: 1976 },
    { title: "Superstition", artist: "Stevie Wonder", year: 1972 },
    { title: "Oxygène", artist: "Jean-Michel Jarre", year: 1976 },
    { title: "Three Times a Lady", artist: "Commodores", year: 1978 },
    { title: "Brick House", artist: "Commodores", year: 1977 },
    { title: "The Very Best of Isaac Hayes", artist: "Isaac Hayes", year: 1969 },
    { title: "Shaft", artist: "Isaac Hayes", year: 1971 },
    { title: "Feel Like Makin' Love", artist: "Bad Company", year: 1975 },
    { title: "Free", artist: "Free", year: 1969 },
    { title: "Joy", artist: "Alicia Keys", year: 2007 },
    { title: "CTRL", artist: "SZA", year: 2017 },
    { title: "Malibu", artist: "Anderson .Paak", year: 2016 },
    { title: "Ox Blood", artist: "Blood Orange", year: 2014 },
    { title: "Negro Swan", artist: "Blood Orange", year: 2018 },
    { title: "Blonde", artist: "Frank Ocean", year: 2016 },
    { title: "Channel Orange", artist: "Frank Ocean", year: 2012 },
    { title: "A Seat at the Table", artist: "Solange", year: 2016 },
    { title: "Saint Heron", artist: "Solange", year: 2010 },
    { title: "An Evening With Silk Sonic", artist: "Silk Sonic", year: 2021 },
  ],
  "Hip Hop": [
    { title: "Grandmaster Flash and Furious Five", artist: "Grandmaster Flash", year: 1982 },
    { title: "The Message", artist: "Grandmaster Flash", year: 1982 },
    { title: "Raising Hell", artist: "Run-D.M.C.", year: 1986 },
    { title: "King of Rock", artist: "Run-D.M.C.", year: 1985 },
    { title: "It Takes a Nation of Millions to Hold Us Back", artist: "Public Enemy", year: 1988 },
    { title: "Fear of a Black Planet", artist: "Public Enemy", year: 1990 },
    { title: "Illmatic", artist: "Nas", year: 1994 },
    { title: "It Was Written", artist: "Nas", year: 1996 },
    { title: "All Eyez on Me", artist: "Tupac", year: 1996 },
    { title: "Me Against the World", artist: "Tupac", year: 1995 },
    { title: "Ready to Die", artist: "The Notorious B.I.G.", year: 1994 },
    { title: "Life After Death", artist: "The Notorious B.I.G.", year: 1997 },
    { title: "Reasonable Doubt", artist: "Jay-Z", year: 1996 },
    { title: "In My Lifetime, Vol. 1", artist: "Jay-Z", year: 1997 },
    { title: "The Blueprint", artist: "Jay-Z", year: 2001 },
    { title: "It Was Written", artist: "Nas", year: 1996 },
    { title: "Paid in Full", artist: "Rakim & Eric B", year: 1987 },
    { title: "Paid in Full", artist: "Rakim", year: 1987 },
    { title: "Licensed to Ill", artist: "Beastie Boys", year: 1986 },
    { title: "Paul's Boutique", artist: "Beastie Boys", year: 1989 },
    { title: "Doggystyle", artist: "Snoop Dogg", year: 1993 },
    { title: "Ginuwine... the Bachelor", artist: "Ginuwine", year: 1996 },
    { title: "Get Rich or Die Tryin'", artist: "50 Cent", year: 2003 },
    { title: "The Eminem Show", artist: "Eminem", year: 2002 },
    { title: "Marshall Mathers LP", artist: "Eminem", year: 2000 },
    { title: "Late Registration", artist: "Kanye West", year: 2005 },
    { title: "The College Dropout", artist: "Kanye West", year: 2004 },
    { title: "Yeezus", artist: "Kanye West", year: 2013 },
    { title: "good kid, m.A.A.d city", artist: "Kendrick Lamar", year: 2012 },
    { title: "To Pimp a Butterfly", artist: "Kendrick Lamar", year: 2015 },
  ],
  Reggae: [
    { title: "Legend", artist: "Bob Marley", year: 1984 },
    { title: "Exodus", artist: "Bob Marley", year: 1977 },
    { title: "Rastaman Vibration", artist: "Bob Marley", year: 1976 },
    { title: "Catch a Fire", artist: "The Wailers", year: 1973 },
    { title: "Burnin'", artist: "The Wailers", year: 1973 },
    { title: "Legalize It", artist: "Peter Tosh", year: 1976 },
    { title: "Equal Rights", artist: "Peter Tosh", year: 1977 },
    { title: "Hail to the King", artist: "Burning Spear", year: 1980 },
    { title: "Marcus Garvey", artist: "Burning Spear", year: 1975 },
    { title: "The Harder They Come", artist: "Jimmy Cliff", year: 1972 },
    { title: "Wonderful World, Beautiful People", artist: "Jimmy Cliff", year: 1969 },
    { title: "Funky Kingston", artist: "Toots and the Maytals", year: 1973 },
    { title: "Pressure Drop", artist: "Toots and the Maytals", year: 1969 },
    { title: "Survival", artist: "Bob Marley", year: 1979 },
    { title: "Uprising", artist: "Bob Marley", year: 1980 },
    { title: "Kaya", artist: "Bob Marley", year: 1978 },
    { title: "Confrontation", artist: "Bob Marley", year: 1983 },
    { title: "Natty Dread", artist: "Bob Marley", year: 1974 },
    { title: "Live!", artist: "Bob Marley", year: 1975 },
    { title: "Rastaman's Vision", artist: "Peter Tosh", year: 1971 },
    { title: "Bush Doctor", artist: "Peter Tosh", year: 1978 },
    { title: "The Harder They Come", artist: "Jimmy Cliff", year: 1972 },
    { title: "Every Man Thrive", artist: "Culture", year: 1979 },
    { title: "Two Sevens Clash", artist: "Culture", year: 1977 },
    { title: "Mikey Dread Presents Jamaican Music", artist: "Mikey Dread", year: 1979 },
    { title: "Dub Pedigree", artist: "King Tubby", year: 1974 },
    { title: "Dub from the Roots", artist: "Lee Perry", year: 1973 },
    { title: "Rastafarian", artist: "Max Romeo", year: 1976 },
    { title: "No Escape", artist: "Alborosie", year: 2007 },
    { title: "Beyond the Border", artist: "Alborosie", year: 2010 },
  ],
};

const PRICE_BY_GENRE: Record<string, number> = {
  Rock: 89.99,
  Jazz: 99.99,
  Pop: 79.99,
  Electronic: 85.99,
  Classical: 109.99,
  "Funk / Soul": 94.99,
  "Hip Hop": 89.99,
  Reggae: 84.99,
};

// Multiplicadores de preço por artista (mais famosos = mais caros)
const ARTIST_PRICE_MULTIPLIER: Record<string, number> = {
  "Pink Floyd": 1.5,
  "The Beatles": 1.6,
  "Led Zeppelin": 1.4,
  "David Bowie": 1.3,
  "The Rolling Stones": 1.4,
  Queen: 1.3,
  "AC/DC": 1.2,
  Metallica: 1.2,
  "Miles Davis": 1.4,
  "John Coltrane": 1.3,
  "Chet Baker": 1.2,
  "Duke Ellington": 1.3,
  "Billie Holiday": 1.4,
  "Charlie Parker": 1.3,
  "Thelonious Monk": 1.2,
  "Michael Jackson": 1.5,
  Prince: 1.4,
  Madonna: 1.3,
  "Elton John": 1.3,
  "Stevie Wonder": 1.3,
  Kraftwerk: 1.3,
  "Daft Punk": 1.2,
  "Boards of Canada": 1.1,
  "Aphex Twin": 1.1,
  Modjo: 1.0,
  "Fatboy Slim": 1.0,
  "Wolfgang Amadeus Mozart": 1.4,
  "Ludwig van Beethoven": 1.4,
  "Johann Sebastian Bach": 1.3,
  "Frédéric Chopin": 1.2,
  "Pyotr Ilyich Tchaikovsky": 1.2,
  "Igor Stravinsky": 1.2,
  "James Brown": 1.3,
  "Aretha Franklin": 1.4,
  "Curtis Mayfield": 1.2,
  "Al Green": 1.1,
  "Marvin Gaye": 1.2,
  "Grandmaster Flash": 1.2,
  "Run-D.M.C.": 1.2,
  "Public Enemy": 1.1,
  Nas: 1.1,
  Tupac: 1.2,
  "The Notorious B.I.G.": 1.2,
  "Jay-Z": 1.1,
  "Bob Marley": 1.4,
  "Peter Tosh": 1.2,
  "Burning Spear": 1.1,
  "Jimmy Cliff": 1.1,
  "Toots and the Maytals": 1.0,
};

/**
 * Filtra compilações, remasters suspeitas e edições especiais
 */
function isCompilation(title: string, year: number): boolean {
  const lowerTitle = title.toLowerCase();

  // Padrões de compilação
  const compilationPatterns = [
    /best of/i,
    /greatest hits/i,
    /compilation/i,
    /live (at|in)/i,
    /anthology/i,
    /collection/i,
    /rarities/i,
  ];

  for (const pattern of compilationPatterns) {
    if (pattern.test(title)) return true;
  }

  // Remaster muito recente de disco antigo (suspeito)
  if (title.match(/remaster|deluxe|edition|reissue/i)) {
    // Se o disco é antigo (pré-1980) e "remaster" é bem recente (pós-2015), pode ser suspeito
    // Mas vamos ser permissivo - manter remasters
    return false;
  }

  return false;
}

async function fetchDiscogsVinyls(token: string): Promise<VinylEntry[]> {
  const vinyls: VinylEntry[] = [];
  const seenTitles = new Set<string>();
  const baseUrl = "https://api.discogs.com";
  const headers = {
    Authorization: `Discogs token=${token}`,
    "User-Agent": "Liverpool Discos Vinyl Catalog Importer/1.0",
  };

  // Usa lista hardcoded de discos icônicos
  for (const [genre, albums] of Object.entries(ICONIC_ALBUMS_BY_GENRE)) {
    console.log(`📀 Importando ${albums.length} vinis de ${genre}...`);

    for (const album of albums) {
      if (vinyls.length >= 240) break;

      try {
        // Busca exato pelo título + artista
        const searchUrl = `${baseUrl}/database/search?q=${encodeURIComponent(
          `${album.artist} ${album.title}`
        )}&type=release&format=Vinyl&per_page=5`;

        const response = await fetch(searchUrl, { headers });

        if (!response.ok) {
          console.warn(`⚠️ Erro ao buscar "${album.title}" - ${album.artist}`);
          continue;
        }

        const data = (await response.json()) as { results: DiscogsRelease[] };
        const results = data.results || [];

        // Pega o primeiro resultado (mais relevante)
        const release = results[0];
        if (!release) {
          console.warn(`⚠️ Nenhum resultado para "${album.title}" - ${album.artist}`);
          continue;
        }

        // Calcular preço
        const basePrice = PRICE_BY_GENRE[genre] || 89.99;
        const artistMultiplier = ARTIST_PRICE_MULTIPLIER[album.artist] || 1.0;
        const randomVariation = 0.9 + Math.random() * 0.2;
        const finalPrice = Math.round(basePrice * artistMultiplier * randomVariation * 100) / 100;

        const vinyl: VinylEntry = {
          id: `vinyl-${release.id}`,
          title: album.title,
          artist: album.artist,
          year: album.year,
          genre: genre,
          styles: release.styles || release.style || [genre],
          coverUrl: release.cover_image || release.thumb || "",
          price: finalPrice,
          stock: Math.floor(Math.random() * 15) + 5,
          discogsId: release.id.toString(),
        };

        if (vinyl.coverUrl) {
          vinyls.push(vinyl);
          console.log(`  ✓ ${album.title} (${album.artist})`);
        } else {
          console.warn(`⚠️ Sem imagem: "${album.title}"`);
        }

        // Polite rate limiting
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`❌ Erro ao buscar "${album.title}":`, error);
      }
    }
  }

  return vinyls;
}

async function main() {
  const token = process.argv[2];

  if (!token) {
    console.error("❌ Uso: npx ts-node src/scripts/import-discogs.ts <DISCOGS_TOKEN>");
    console.error(
      "📖 Gere um token gratuito em: https://www.discogs.com/settings/developers"
    );
    process.exit(1);
  }

  console.log("🚀 Iniciando importação do catálogo Discogs...");
  const vinyls = await fetchDiscogsVinyls(token);

  if (vinyls.length === 0) {
    console.error("❌ Nenhum vinil encontrado. Verifique o token e a conexão.");
    process.exit(1);
  }

  // Ensure data directory exists
  const dataDir = path.join(__dirname, "../../data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // Write to catalog.json
  const catalogPath = path.join(dataDir, "catalog.json");
  fs.writeFileSync(catalogPath, JSON.stringify(vinyls, null, 2));

  console.log(`✅ Catálogo importado com sucesso!`);
  console.log(`📊 Total de vinis: ${vinyls.length}`);
  console.log(`💾 Salvo em: ${catalogPath}`);
  console.log("\n📋 Resumo por gênero:");
  for (const genre of Object.keys(ICONIC_ALBUMS_BY_GENRE)) {
    const count = vinyls.filter((v) => v.genre === genre).length;
    if (count > 0) {
      console.log(`   ${genre}: ${count} vinis`);
    }
  }
}

main().catch(console.error);
