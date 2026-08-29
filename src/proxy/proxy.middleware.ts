import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { PrismaService } from '../prisma/prisma.service';
import { DeploymentUrlService } from '../deployments/deployment-url.service';

@Injectable()
export class ProxyMiddleware implements NestMiddleware {
  private readonly logger = new Logger(ProxyMiddleware.name);
  private proxy: any;

  constructor(
    private readonly prisma: PrismaService,
    private readonly urlService: DeploymentUrlService,
  ) {
    this.proxy = createProxyMiddleware({
      target: 'http://127.0.0.1', 
      changeOrigin: true,
      ws: true,
      router: async (req) => {
        const host = req.headers.host;
        if (!host) return 'http://127.0.0.1:9999';

        const deploymentId = this.urlService.getDeploymentIdFromHost(host);
        if (!deploymentId) return 'http://127.0.0.1:9999';

        try {
          const deployments = await this.prisma.deployment.findMany({
            where: { status: 'RUNNING', port: { not: null } },
            select: { id: true, port: true }
          });
          
          const deployment = deployments.find(d => d.id.replace(/-/g, '').toLowerCase() === deploymentId);

          if (deployment && deployment.port) {
            return `http://127.0.0.1:${deployment.port}`;
          }
        } catch (e) {
          this.logger.error('Proxy routing error', e);
        }
        return 'http://127.0.0.1:9999'; 
      },
      on: {
        error: (err, req, res) => {
          if (res && !(res as any).headersSent) {
            (res as Response).status(503).send(`
              <html>
                <body style="font-family: sans-serif; text-align: center; padding: 50px;">
                  <h2>Deployment Not Available</h2>
                  <p>The application is either stopped, crashed, or still starting.</p>
                  <p>Check the deploy-nest dashboard for details.</p>
                </body>
              </html>
            `);
          }
        }
      }
    });
  }

  use(req: Request, res: Response, next: NextFunction) {
    const host = req.headers.host;
    if (host) {
      const deploymentId = this.urlService.getDeploymentIdFromHost(host);
      
      if (deploymentId && deploymentId !== 'localhost') {
        return this.proxy(req, res, next);
      }
    }
    
    next();
  }
}
