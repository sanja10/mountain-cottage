import type { Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../../models/User.js';
import { RegistrationRequest } from '../../models/RegistrationRequest.js';

const PASSWORD_RX =
/^(?=.{6,10}$)(?=(?:.*[a-z]){3})(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[A-Za-z][A-Za-z0-9^$.*?!@#%&/\\,><':;|_~`+\-=\[\]\(\)\{\}"]{5,9}$/;

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret';
const DEV_AUTO_APPROVE = process.env.DEV_AUTO_APPROVE === '1';

// --- Schemas ---
const loginSchema = z.object({
  usernameOrEmail: z.string().trim().min(1),
  password: z.string().min(1),
});

const registerSchema = z.object({
  username: z.string().trim().min(3),
  email: z.string().email(),
  password: z.string().regex(PASSWORD_RX, 'Lozinka nije u traženom formatu'),
  role: z.enum(['OWNER', 'TOURIST']),
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  gender: z.enum(['M','Z']).optional(),
  address: z.string().trim().optional(),
  phone: z.string().trim().optional(),
});

const changePwdSchema = z.object({
  usernameOrEmail: z.string().trim().min(1),
  oldPassword: z.string().min(1),
  newPassword: z.string().regex(PASSWORD_RX, 'Lozinka nije u traženom formatu'),
  newPasswordConfirm: z.string().min(1),
}).refine((d) => d.newPassword === d.newPasswordConfirm, {
  path: ['newPasswordConfirm'],
  message: 'Nova lozinka i potvrda se ne poklapaju',
});

// --- Helpers ---
function signToken(user: any) {
  const payload = { sub: String(user._id), role: user.role, username: user.username };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '2h' });
}

async function findByUsernameOrEmail(usernameOrEmail: string) {
  const q = { $or: [{ username: usernameOrEmail }, { email: usernameOrEmail }] };
  return User.findOne(q).exec();
}

// --- Controllers ---
export async function login(req: Request, res: Response) {
  try {
    const { usernameOrEmail, password } = loginSchema.parse(req.body);
    const user = await findByUsernameOrEmail(usernameOrEmail);
    if (!user || (user.role !== 'OWNER' && user.role !== 'TOURIST')) {
      return res.status(400).json({ message: 'Neispravni kredencijali' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Nalog nije aktiviran.' });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(400).json({ message: 'Neispravni kredencijali' });

    const token = signToken(user);
    res.json({ token, user: { id: user._id, role: user.role, username: user.username, email: user.email } });
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ message: 'Validacija nije prošla', details: err.issues });
    res.status(500).json({ message: 'Server error' });
  }
}

export async function register(req: Request, res: Response) {
  try {
    const data = registerSchema.parse(req.body);

    // Zauzetost
    const exists = await User.findOne({ $or: [{ username: data.username }, { email: data.email }] }).exec();
    if (exists) return res.status(409).json({ message: 'Korisničko ime ili e-mail već postoje' });

    // Ako je ranije odbijeno istim username/email, rezervisano je ime/e-mail
    const rejectedSame = await RegistrationRequest.findOne({
      status: 'REJECTED',
      $or: [{ username: data.username }, { email: data.email }],
    }).exec();
    if (rejectedSame) return res.status(409).json({ message: 'Ovo korisničko ime ili e-mail su rezervisani nakon odbijanja' });

    const passwordHash = await bcrypt.hash(data.password, 11);

    // DEV režim: odmah aktiviraj nalog (nema admina za početak)
    const isActive = DEV_AUTO_APPROVE ? true : false;

    const user = await User.create({
      username: data.username,
      email: data.email,
      passwordHash,
      role: data.role,
      firstName: data.firstName,
      lastName: data.lastName,
      gender: data.gender,
      address: data.address,
      phone: data.phone,
      isActive,
    });

    // I dalje vodimo evidenciju zahteva
    await RegistrationRequest.create({
      userRef: user._id,
      username: data.username,
      email: data.email,
      desiredRole: data.role,
      status: DEV_AUTO_APPROVE ? 'APPROVED' : 'PENDING',
      createdAt: new Date(),
      decidedAt: DEV_AUTO_APPROVE ? new Date() : undefined,
    });

    if (DEV_AUTO_APPROVE) {
      const token = signToken(user);
      return res.status(201).json({
        message: 'Nalog kreiran i aktiviran (DEV).',
        token,
        user: { id: user._id, role: user.role, username: user.username, email: user.email },
      });
    }

    res.status(201).json({ message: 'Zahtev za registraciju je poslat. Sačekajte odobrenje administratora.' });
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ message: 'Validacija nije prošla', details: err.issues });
    res.status(500).json({ message: 'Server error' });
  }
}

export async function changePassword(req: Request, res: Response) {
  try {
    const { usernameOrEmail, oldPassword, newPassword } = changePwdSchema.parse(req.body);

    const user = await findByUsernameOrEmail(usernameOrEmail);
    if (!user) return res.status(400).json({ message: 'Korisnik ne postoji' });

    if (oldPassword === newPassword) {
      return res.status(400).json({ message: 'Stara i nova lozinka ne smeju biti iste' });
    }

    const ok = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!ok) return res.status(400).json({ message: 'Stara lozinka nije ispravna' });

    user.passwordHash = await bcrypt.hash(newPassword, 11);
    await user.save();

    res.json({ message: 'Lozinka uspešno promenjena. Prijavite se ponovo.' });
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ message: 'Validacija nije prošla', details: err.issues });
    res.status(500).json({ message: 'Server error' });
  }
}
