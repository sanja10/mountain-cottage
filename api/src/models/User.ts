import { Schema, model, Document } from 'mongoose';

export type UserRole = 'ADMIN' | 'OWNER' | 'TOURIST';

export interface IUser extends Document {
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  firstName?: string;
  lastName?: string;
  gender?: 'M' | 'Z';
  address?: string;
  phone?: string;
  creditCardEnc?: string;
  cardBrand?: string;
  cardLast4?: string;
  profileImagePath?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: { type: String, unique: true, required: true, index: true },
    email: { type: String, unique: true, required: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['ADMIN', 'OWNER', 'TOURIST'], required: true },
    firstName: String,
    lastName: String,
    gender: { type: String, enum: ['M', 'Z'] },
    address: String,
    phone: String,
    creditCardEnc: String,
    cardBrand: String,
    cardLast4: String,
    profileImagePath: String,
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const User = model<IUser>('User', UserSchema);
