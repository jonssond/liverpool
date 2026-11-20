import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('vinyls')
export class Vinyl {
  @PrimaryColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column()
  artist: string;

  @Column()
  year: number;

  @Column()
  genre: string; // Rock, Jazz, Pop, Electronic, Classical, Prog, Hip Hop, Soul, etc.

  @Column('text', { array: true })
  styles: string[]; // Additional styles/tags

  @Column({ nullable: true })
  coverUrl: string;

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;

  @Column()
  stock: number;

  @Column({ nullable: true })
  discogsId: string; // Reference to Discogs API ID, for future updates

  @Column({ default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
