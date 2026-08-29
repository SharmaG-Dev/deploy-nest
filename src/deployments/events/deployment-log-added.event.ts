export class DeploymentLogAddedEvent {
  constructor(
    public readonly id: string,
    public readonly deploymentId: string,
    public readonly message: string,
    public readonly timestamp: Date,
  ) {}
}
