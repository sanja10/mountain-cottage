import { Schema, model, Document, Types } from 'mongoose';

export type RegStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface IRegistrationRequest extends Document {
  userRef: Types.ObjectId;
  username: string;
  email: string;
  desiredRole: 'OWNER' | 'TOURIST';
  status: RegStatus;
  adminNote?: string;
  createdAt: Date;
  decidedAt?: Date;
}

const RegistrationRequestSchema = new Schema<IRegistrationRequest>({
  userRef: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  username: { type: String, required: true, index: true },
  email: { type: String, required: true, index: true },
  desiredRole: { type: String, enum: ['OWNER','TOURIST'], required: true },
  status: { type: String, enum: ['PENDING','APPROVED','REJECTED'], default: 'PENDING', index: true },
  adminNote: String,
  createdAt: { type: Date, default: Date.now },
  decidedAt: Date,
});

export const RegistrationRequest = model<IRegistrationRequest>('RegistrationRequest', RegistrationRequestSchema);
