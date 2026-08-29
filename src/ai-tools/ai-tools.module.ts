import { Module, OnModuleInit } from '@nestjs/common';
import { AiToolRegistry } from './ai-tool.registry';
import { PrismaModule } from '../prisma/prisma.module';
import { DockerModule } from '../docker/docker.module';
import { GetDeploymentStatusTool } from './deployment/get-deployment-status.tool';
import { GetDeploymentLogsTool } from './deployment/get-deployment-logs.tool';
import { ExecuteTerminalCommandTool } from './terminal/execute-terminal-command.tool';
import { GetContainerLogsTool } from './terminal/get-container-logs.tool';
import { GetTerminalHistoryTool } from './terminal/get-terminal-history.tool';
import { ListDirectoryStructureTool } from './terminal/list-directory-structure.tool';
import { SearchWebTool } from './research/search-web.tool';
import { SaveDeploymentSecretTool } from './deployment/save-deployment-secret.tool';
import { UpdateDeploymentStatusTool } from './deployment/update-deployment-status.tool';
import { GetProjectDetailsTool } from './deployment/get-project-details.tool';
import { StartDeploymentTool } from './deployment/start-deployment.tool';
import { StopDeploymentTool } from './deployment/stop-deployment.tool';
import { RestartDeploymentTool } from './deployment/restart-deployment.tool';
import { SecretsService } from '../deployments/secrets.service';
import { S3Service } from '../common/services/s3.service';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [PrismaModule, DockerModule, BullModule.registerQueue({ name: 'deployment' })],
  providers: [
    AiToolRegistry,
    GetDeploymentStatusTool,
    GetDeploymentLogsTool,
    ExecuteTerminalCommandTool,
    GetContainerLogsTool,
    GetTerminalHistoryTool,
    ListDirectoryStructureTool,
    SearchWebTool,
    SaveDeploymentSecretTool,
    UpdateDeploymentStatusTool,
    GetProjectDetailsTool,
    StartDeploymentTool,
    StopDeploymentTool,
    RestartDeploymentTool,
    SecretsService,
    S3Service,
  ],
  exports: [AiToolRegistry],
})
export class AiToolsModule implements OnModuleInit {
  constructor(
    private readonly registry: AiToolRegistry,
    private readonly getDeploymentStatusTool: GetDeploymentStatusTool,
    private readonly getDeploymentLogsTool: GetDeploymentLogsTool,
    private readonly executeTerminalCommandTool: ExecuteTerminalCommandTool,
    private readonly getContainerLogsTool: GetContainerLogsTool,
    private readonly getTerminalHistoryTool: GetTerminalHistoryTool,
    private readonly listDirectoryStructureTool: ListDirectoryStructureTool,
    private readonly saveDeploymentSecretTool: SaveDeploymentSecretTool,
    private readonly updateDeploymentStatusTool: UpdateDeploymentStatusTool,
    private readonly getProjectDetailsTool: GetProjectDetailsTool,
    private readonly startDeploymentTool: StartDeploymentTool,
    private readonly stopDeploymentTool: StopDeploymentTool,
    private readonly restartDeploymentTool: RestartDeploymentTool,
    private readonly searchWebTool: SearchWebTool,
  ) {}

  onModuleInit() {
    this.registry.register(this.getDeploymentStatusTool);
    this.registry.register(this.getDeploymentLogsTool);
    this.registry.register(this.executeTerminalCommandTool);
    this.registry.register(this.getContainerLogsTool);
    this.registry.register(this.getTerminalHistoryTool);
    this.registry.register(this.listDirectoryStructureTool);
    this.registry.register(this.saveDeploymentSecretTool);
    this.registry.register(this.updateDeploymentStatusTool);
    this.registry.register(this.getProjectDetailsTool);
    this.registry.register(this.startDeploymentTool);
    this.registry.register(this.stopDeploymentTool);
    this.registry.register(this.restartDeploymentTool);
    this.registry.register(this.searchWebTool);
  }
}
