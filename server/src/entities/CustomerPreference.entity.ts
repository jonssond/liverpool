import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Customer } from './Customer.entity';

@Entity('customer_preferences')
@Unique(['customerId'])
export class CustomerPreference {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  customerId: string;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer: Customer;

  @Column('text', { array: true })
  favoriteGenres: string[]; // Genres user explicitly said they like

  @Column('text', { array: true })
  favoriteArtists: string[]; // Artists user explicitly mentioned

  @Column()
  origin: 'chat' | 'inferred'; // 'chat' = user told us, 'inferred' = derived from purchase history

  @UpdateDateColumn()
  updatedAt: Date;
}
