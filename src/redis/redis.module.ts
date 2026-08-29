import { Module, Global } from '@nestjs/common';
import { DeploymentLogStreamService } from './deployment-log-stream.service';

@Global()
@Module({
  providers: [DeploymentLogStreamService],
  exports: [DeploymentLogStreamService],
})
export class RedisModule {}
