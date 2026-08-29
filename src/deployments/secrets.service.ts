import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as crypto from 'crypto';
import { ENV } from '../config/env.config';

@Injectable()
export class SecretsService {
  private readonly logger = new Logger(SecretsService.name);
  
  private readonly algorithm = 'aes-256-cbc';
  private readonly secretKey = ENV.ENCRYPTION_SECRET;

  constructor(private readonly prisma: PrismaService) {}

  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, Buffer.from(this.secretKey), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
  }

  private decrypt(text: string): string {
    try {
      const textParts = text.split(':');
      const iv = Buffer.from(textParts.shift()!, 'hex');
      const encryptedText = Buffer.from(textParts.join(':'), 'hex');
      const decipher = crypto.createDecipheriv(this.algorithm, Buffer.from(this.secretKey), iv);
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString();
    } catch (e) {
      this.logger.error(`Failed to decrypt value: ${e.message}`);
      return '';
    }
  }

  async saveSecret(deploymentId: string, key: string, value: string) {
    const encryptedValue = this.encrypt(value);
    
    return this.prisma.deploymentSecret.upsert({
      where: {
        deploymentId_key: {
          deploymentId,
          key,
        },
      },
      update: {
        value: encryptedValue,
      },
      create: {
        deploymentId,
        key,
        value: encryptedValue,
      },
    });
  }

  async getSecrets(deploymentId: string): Promise<Record<string, string>> {
    const secrets = await this.prisma.deploymentSecret.findMany({
      where: { deploymentId },
    });

    const decryptedSecrets: Record<string, string> = {};
    for (const secret of secrets) {
      const decrypted = this.decrypt(secret.value);
      if (decrypted) {
        decryptedSecrets[secret.key] = decrypted;
      }
    }
    
    return decryptedSecrets;
  }
}
