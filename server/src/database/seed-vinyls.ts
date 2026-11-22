import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import { AppDataSource } from "./data-source.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { ChatMessage } from "../entities/ChatMessage.entity.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface CatalogEntry {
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

export async function seedVinyls() {
  const vinylRepo = AppDataSource.getRepository(Vinyl);
  const chatRepo = AppDataSource.getRepository(ChatMessage);

  // Verificar se já tem vinis
  const vinylCount = await vinylRepo.count();
  if (vinylCount > 0) {
    console.log("✓ Vinis já seedados");
    return;
  }

  try {
    // Ler catalog.json
    const catalogPath = path.join(__dirname, "../../data/catalog.json");

    if (!fs.existsSync(catalogPath)) {
      console.warn(
        `⚠️ Catálogo não encontrado em ${catalogPath}. Use: npx ts-node src/scripts/import-discogs.ts <TOKEN>`
      );
      return;
    }

    const catalogData = JSON.parse(fs.readFileSync(catalogPath, "utf-8")) as CatalogEntry[];

    console.log(`📀 Seedando ${catalogData.length} vinis...`);

    // Criar entidades Vinyl
    const vinyls = catalogData.map((entry) =>
      vinylRepo.create({
        id: randomUUID(),
        title: entry.title,
        artist: entry.artist,
        year: entry.year,
        genre: entry.genre,
        styles: entry.styles,
        coverUrl: entry.coverUrl,
        price: entry.price,
        stock: entry.stock,
        discogsId: entry.discogsId,
      })
    );

    await vinylRepo.save(vinyls);
    console.log(`✓ ${vinyls.length} vinis salvos`);
  } catch (error) {
    console.error("❌ Erro ao seedar vinis:", error);
  }
}
