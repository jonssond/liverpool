import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Customer } from './Customer.entity.js';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  customerId: string;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer: Customer;

  @Column('varchar')
  role: 'user' | 'assistant';

  @Column('text')
  message: string;

  @Column('uuid', { array: true, nullable: true })
  suggestedVinylIds: string[];

  @Column('varchar', { nullable: true })
  rating: 'helpful' | 'not_helpful' | null;

  @Column('varchar', { default: 'gemini-3.5-flash' })
  modelVersion: string;

  @CreateDateColumn()
  createdAt: Date;
}
