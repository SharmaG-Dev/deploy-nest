/*
  Warnings:

  - The values [CREATING,DOWNLOADING,READY] on the enum `DeploymentStatus` will be removed. If these variants are still used in the database, this will fail.
  - The `projectManifest` column on the `deployments` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "DeploymentStatus_new" AS ENUM ('PENDING', 'UPLOADING', 'EXTRACTING', 'ANALYZING', 'CONFIGURATION_REQUIRED', 'CONFIGURED', 'DEPLOYING', 'BUILDING', 'STARTING', 'HEALTH_CHECKING', 'RUNNING', 'STOPPING', 'STOPPED', 'FAILED');
ALTER TABLE "public"."deployments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "deployments" ALTER COLUMN "status" TYPE "DeploymentStatus_new" USING ("status"::text::"DeploymentStatus_new");
ALTER TYPE "DeploymentStatus" RENAME TO "DeploymentStatus_old";
ALTER TYPE "DeploymentStatus_new" RENAME TO "DeploymentStatus";
DROP TYPE "public"."DeploymentStatus_old";
ALTER TABLE "deployments" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- AlterTable
ALTER TABLE "deployments" DROP COLUMN "projectManifest",
ADD COLUMN     "projectManifest" JSONB;

-- CreateTable
CREATE TABLE "deployment_secrets" (
    "id" TEXT NOT NULL,
    "deploymentId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "deployment_secrets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "deployment_secrets_deploymentId_key_key" ON "deployment_secrets"("deploymentId", "key");

-- AddForeignKey
ALTER TABLE "deployment_secrets" ADD CONSTRAINT "deployment_secrets_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "deployments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
