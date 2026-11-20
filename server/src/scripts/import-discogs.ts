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
  artists: Array<{ name: string }>;
  year: number;
  genres: string[];
  styles: string[];
  thumb: string;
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

const GENRES_TO_SEARCH = [
  "Rock",
  "Jazz",
  "Pop",
  "Electronic",
  "Classical",
  "Funk / Soul",
  "Hip Hop",
  "Reggae",
];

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

async function fetchDiscogsVinyls(token: string): Promise<VinylEntry[]> {
  const vinyls: VinylEntry[] = [];
  const baseUrl = "https://api.discogs.com";
  const headers = {
    Authorization: `Discogs token=${token}`,
    "User-Agent": "Liverpool Discos Vinyl Catalog Importer/1.0",
  };

  for (const genre of GENRES_TO_SEARCH) {
    console.log(`📀 Buscando vinis de ${genre}...`);

    try {
      // Search by genre, filter by format=Vinyl
      const searchUrl = `${baseUrl}/database/search?q=*&genre=${encodeURIComponent(
        genre
      )}&format=Vinyl&per_page=50`;

      const response = await fetch(searchUrl, { headers });

      if (!response.ok) {
        console.warn(`⚠️ Erro na busca de ${genre}: ${response.status}`);
        continue;
      }

      const data = (await response.json()) as { results: DiscogsRelease[] };
      const results = data.results || [];

      for (const release of results.slice(0, 30)) {
        // Limit to 30 per genre
        if (!release.artists || release.artists.length === 0) continue;

        const vinyl: VinylEntry = {
          id: `vinyl-${release.id}`,
          title: release.title.split(" - ").pop() || release.title,
          artist: release.artists[0].name,
          year: release.year || 2000,
          genre: genre,
          styles: release.styles || [genre],
          coverUrl: release.thumb || "",
          price: PRICE_BY_GENRE[genre] || 89.99,
          stock: Math.floor(Math.random() * 15) + 5, // Random stock 5-20
          discogsId: release.id.toString(),
        };

        vinyls.push(vinyl);
      }

      // Polite rate limiting
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`❌ Erro ao buscar ${genre}:`, error);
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
  for (const genre of GENRES_TO_SEARCH) {
    const count = vinyls.filter((v) => v.genre === genre).length;
    if (count > 0) {
      console.log(`   ${genre}: ${count} vinis`);
    }
  }
}

main().catch(console.error);
