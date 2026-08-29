import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProjectsModule } from './projects/projects.module';
import { DeploymentsModule } from './deployments/deployments.module';
import { ChatModule } from './chat/chat.module';
import { AiModule } from './ai/ai.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { DockerModule } from './docker/docker.module';
import { SocketModule } from './socket/socket.module';

import { BullModule } from '@nestjs/bullmq';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { redisConfig } from './config';
import { RedisModule } from './redis/redis.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'public'),
      exclude: ['/api/(.*)', '/projects/:path(.*)', '/projects', '/auth/:path(.*)', '/auth', '/deployments/:path(.*)', '/deployments'],
    }),
    EventEmitterModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: redisConfig.host,
        port: redisConfig.port,
      },
    }),
    RedisModule,
    SocketModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    ProjectsModule,
    DeploymentsModule,
    ChatModule,
    AiModule,
    IngestionModule,
    DockerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

