import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Customer } from './Customer.entity';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  customerId: string;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer: Customer;

  @Column()
  role: 'user' | 'assistant'; // Who sent the message

  @Column('text')
  message: string;

  @Column('uuid', { array: true, nullable: true })
  suggestedVinylIds: string[]; // Vinyl IDs suggested by the assistant

  @Column({ nullable: true })
  rating: 'helpful' | 'not_helpful' | null; // User feedback

  @Column({ default: 'gemini-2.0-flash' })
  modelVersion: string; // Track which model generated the response

  @CreateDateColumn()
  createdAt: Date;
}
