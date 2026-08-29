const Docker = require('dockerode');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const docker = new Docker();

async function run() {
  const s3 = new S3Client({
    endpoint: 'http://localhost:9000',
    region: 'us-east-1',
    credentials: { accessKeyId: 'minioadmin', secretAccessKey: 'minioadmin123' },
    forcePathStyle: true,
  });
  const presignedUrl = await getSignedUrl(s3, new GetObjectCommand({ Bucket: 'lets-deploy', Key: 'test.zip' }), { expiresIn: 3600 });
  const dockerAccessibleUrl = presignedUrl.replace(/localhost/g, 'host.docker.internal').replace(/127\.0\.0\.1/g, 'host.docker.internal');
  
  const container = docker.getContainer('c2775f8b22cb'); 
  const exec = await container.exec({
    Cmd: ['bash', '-c', `wget --header="Host: localhost:9000" -O /workspace/test.zip "${dockerAccessibleUrl}"`],
    AttachStdout: true,
    AttachStderr: true,
  });
  
  const stream = await exec.start({ Detach: false });
  stream.on('data', chunk => process.stdout.write(chunk.toString()));
  stream.on('end', async () => {
    const inspect = await exec.inspect();
    console.log('\nExit Code:', inspect.ExitCode);
  });
}
run();
