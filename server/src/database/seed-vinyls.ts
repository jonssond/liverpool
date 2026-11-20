import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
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
        id: entry.id,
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

    // Seed de feedback de exemplo
    // Simulando que Diogo (c1) gostou de recomendações de Rock/Jazz
    // e John (c2) gostou de recomendações de Jazz/Pop
    console.log("📝 Seedando feedback de exemplo...");

    const exampleFeedback: Partial<ChatMessage>[] = [
      {
        id: "msg-1",
        customerId: "c1",
        role: "assistant",
        message:
          "Recomendo 'The Dark Side of the Moon' de Pink Floyd (1973). É uma obra-prima do rock progressivo com som extraordinário em vinil.",
        suggestedVinylIds: ["vinyl-1"],
        rating: "helpful",
        modelVersion: "gemini-3.5-flash",
      },
      {
        id: "msg-2",
        customerId: "c1",
        role: "assistant",
        message: "Para algo mais clássico, 'Kind of Blue' de Miles Davis é imprescindível.",
        suggestedVinylIds: ["vinyl-2"],
        rating: "helpful",
        modelVersion: "gemini-3.5-flash",
      },
      {
        id: "msg-3",
        customerId: "c2",
        role: "assistant",
        message:
          "Se prefere pop, 'Thriller' de Michael Jackson é o álbum mais vendido de todos os tempos.",
        suggestedVinylIds: ["vinyl-4"],
        rating: "helpful",
        modelVersion: "gemini-3.5-flash",
      },
      {
        id: "msg-4",
        customerId: "c2",
        role: "assistant",
        message: "'Moanin'' de Art Blakey é uma joia do hard bop que não pode faltar.",
        suggestedVinylIds: ["vinyl-8"],
        rating: "helpful",
        modelVersion: "gemini-3.5-flash",
      },
    ];

    for (const feedback of exampleFeedback) {
      const msg = chatRepo.create(feedback);
      await chatRepo.save(msg);
    }

    console.log(`✓ ${exampleFeedback.length} mensagens de feedback criadas`);
  } catch (error) {
    console.error("❌ Erro ao seedar vinis:", error);
  }
}
