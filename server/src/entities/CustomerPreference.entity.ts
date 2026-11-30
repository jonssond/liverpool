import { Entity, PrimaryGeneratedColumn, Column, UpdateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Customer } from './Customer.entity.js';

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
  favoriteGenres: string[];

  @Column('text', { array: true })
  favoriteArtists: string[];

  @Column('varchar')
  origin: 'chat' | 'inferred';

  @UpdateDateColumn()
  updatedAt: Date;
}
