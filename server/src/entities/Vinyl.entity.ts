import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('vinyls')
export class Vinyl {
  @PrimaryColumn('uuid')
  id: string;

  @Column('varchar')
  title: string;

  @Column('varchar')
  artist: string;

  @Column('integer')
  year: number;

  @Column('varchar')
  genre: string;

  @Column('text', { array: true })
  styles: string[];

  @Column('varchar', { nullable: true })
  coverUrl: string;

  @Column('decimal', { precision: 10, scale: 2 })
  price: number;

  @Column('integer')
  stock: number;

  @Column('varchar', { nullable: true })
  discogsId: string;

  @Column('timestamp', { default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
