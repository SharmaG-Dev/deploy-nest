import { Injectable } from '@nestjs/common';
import { Deployment } from '@prisma/client';

@Injectable()
export class DeploymentUrlService {
  
  getPreviewUrl(deploymentId: string): string {
    const domain = process.env.PROXY_DOMAIN || 'localhost';
    const protocol = domain.includes('localhost') ? 'http' : 'https';
    
    
    const cleanId = deploymentId.replace(/-/g, '').toLowerCase();
    
    return `${protocol}://${cleanId}.${domain}`;
  }

  
  getDeploymentIdFromHost(host: string): string | null {
    const domain = process.env.PROXY_DOMAIN || 'localhost';
    
    
    if (host.endsWith(`.${domain}`)) {
      const subdomain = host.replace(`.${domain}`, '');
      return subdomain;
    }
    
    return null;
  }
}
