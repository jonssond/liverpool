import { AppDataSource } from "../database/data-source.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { In } from "typeorm";

export class VinylRepository {
  private repository = AppDataSource.getRepository(Vinyl);

  async findAll(): Promise<Vinyl[]> {
    return this.repository.find({ order: { createdAt: "DESC" } });
  }

  async findByIds(ids: string[]): Promise<Vinyl[]> {
    if (ids.length === 0) return [];
    return this.repository.find({ where: { id: In(ids) } });
  }

  async findByGenre(genre: string): Promise<Vinyl[]> {
    return this.repository.find({
      where: { genre },
      order: { createdAt: "DESC" },
    });
  }

  async findByGenres(genres: string[]): Promise<Vinyl[]> {
    if (genres.length === 0) return [];
    return this.repository
      .createQueryBuilder("vinyl")
      .where("vinyl.genre IN (:...genres)", { genres })
      .orderBy("vinyl.createdAt", "DESC")
      .getMany();
  }

  async findByTitle(title: string): Promise<Vinyl[]> {
    return this.repository
      .createQueryBuilder("vinyl")
      .where("LOWER(vinyl.title) ILIKE LOWER(:title)", { title: `%${title}%` })
      .orWhere("LOWER(vinyl.artist) ILIKE LOWER(:artist)", { artist: `%${title}%` })
      .orderBy("vinyl.createdAt", "DESC")
      .take(10)
      .getMany();
  }

  async searchByTerms(terms: string[]): Promise<Vinyl[]> {
    if (terms.length === 0) return [];
    const query = this.repository.createQueryBuilder("vinyl");
    const conditions: string[] = [];
    const params: Record<string, any> = {};

    terms.forEach((term, idx) => {
      const paramName = `term${idx}`;
      params[paramName] = `%${term}%`;
      conditions.push(
        `LOWER(vinyl.title) ILIKE LOWER(:${paramName}) OR LOWER(vinyl.artist) ILIKE LOWER(:${paramName}) OR LOWER(vinyl.genre) ILIKE LOWER(:${paramName})`
      );
    });

    if (conditions.length > 0) {
      query.where(`(${conditions.join(" OR ")})`);
      Object.entries(params).forEach(([key, value]) => {
        query.setParameter(key, value);
      });
    }

    return query.orderBy("vinyl.createdAt", "DESC").getMany();
  }

  async searchByYearRange(startYear: number, endYear: number): Promise<Vinyl[]> {
    return this.repository
      .createQueryBuilder("vinyl")
      .where("vinyl.year BETWEEN :startYear AND :endYear", { startYear, endYear })
      .orderBy("vinyl.createdAt", "DESC")
      .getMany();
  }

  async findById(id: string): Promise<Vinyl | null> {
    return this.repository.findOne({ where: { id } });
  }

  async saveMany(vinyls: Vinyl[]): Promise<Vinyl[]> {
    return this.repository.save(vinyls);
  }

  async countAll(): Promise<number> {
    return this.repository.count();
  }
}

export const vinylRepository = new VinylRepository();
