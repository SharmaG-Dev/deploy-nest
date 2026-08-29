# Chapter 09: Auth, Identity & Cryptography

## 1. Authentication Architecture

The platform implements a stateless **JWT (JSON Web Token)** authentication system combined with **AES-256-CBC encryption at rest** for sensitive data (refresh tokens and user secrets).

---

## 2. Token Lifecycle & Strategy

```
 ┌──────────────┐                                       ┌──────────────┐
 │    CLIENT    │                                       │    NESTJS    │
 └──────┬───────┘                                       └──────┬───────┘
        │ 1. POST /auth/login (email, password)                │
        │─────────────────────────────────────────────────────▶│
        │                                                      │ Verify password (bcrypt)
        │                                                      │ Generate Access Token (7d)
        │                                                      │ Generate Refresh Token (7d)
        │                                                      │ Encrypt Refresh Token (AES-256)
        │                                                      │ Save encrypted token to DB
        │ 2. Return { accessToken, refreshToken, user }        │
        │◀─────────────────────────────────────────────────────│
        │                                                      │
        │ 3. Future Requests (Header: `Bearer <accessToken>`)   │
        │─────────────────────────────────────────────────────▶│
        │                                                      │ AuthGuard verifies signature
        │ 4. HTTP 200 Response                                 │
        │◀─────────────────────────────────────────────────────│
```

---

## 3. Deep Code Breakdown

### 1. Auth Service: [`src/auth/auth.service.ts`](file:///c:/Abhishek/deploy-nest/src/auth/auth.service.ts)

Generates cryptographically signed JWT tokens:
```typescript
private async getTokens(userId: string, email: string) {
  const [accessToken, refreshToken] = await Promise.all([
    this.jwtService.signAsync(
      { sub: userId, email },
      {
        secret: ENV.JWT_ACCESS_SECRET,
        expiresIn: '7d',
      },
    ),
    this.jwtService.signAsync(
      { sub: userId, email },
      {
        secret: ENV.JWT_REFRESH_SECRET,
        expiresIn: '7d',
      },
    ),
  ]);

  return { accessToken, refreshToken };
}
```

### 2. Encryption Engine: [`src/common/services/crypto.service.ts`](file:///c:/Abhishek/deploy-nest/src/common/services/crypto.service.ts)

Uses Node.js native `crypto` module with `aes-256-cbc`:
```typescript
@Injectable()
export class CryptoService {
  private readonly algorithm = 'aes-256-cbc';
  private readonly key = Buffer.from(ENV.ENCRYPTION_SECRET, 'utf-8');

  encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return `${iv.toString('hex')}:${encrypted}`;
  }

  decrypt(encryptedText: string): string {
    const [ivHex, textHex] = encryptedText.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    let decrypted = decipher.update(textHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}
```

### 3. Authentication Guard: [`src/auth/guards/auth.guard.ts`](file:///c:/Abhishek/deploy-nest/src/auth/guards/auth.guard.ts)

Extracts Bearer token from header and verifies JWT signature without unnecessary database round-trips:
```typescript
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Token missing');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: ENV.JWT_ACCESS_SECRET,
      });
      request['user'] = payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    return true;
  }
}
```
