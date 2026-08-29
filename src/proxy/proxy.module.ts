import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { DeploymentsModule } from '../deployments/deployments.module';
import { ProxyMiddleware } from './proxy.middleware';

@Module({
  imports: [PrismaModule, DeploymentsModule],
})
export class ProxyModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ProxyMiddleware).forRoutes('*');
  }
}
