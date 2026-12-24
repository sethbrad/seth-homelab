#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';

const INSTANCE_NAME = 'wireguard-relay';
const SSM_ROLE_NAME = 'wireguard-relay-ssm-role';
const REGION =
  process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-1';

interface ActivationResponse {
  ActivationId: string;
  ActivationCode: string;
}

interface InstanceInfo {
  InstanceId?: string;
  Name?: string;
  PingStatus?: string;
  LastPingDateTime?: string | number;
  RegistrationDate?: string | number;
}

interface DescribeInstancesResponse {
  InstanceInformationList?: InstanceInfo[];
}

function awsJson<T>(args: string[]): T {
  const out = execFileSync(
    'aws',
    [...args, '--region', REGION, '--output', 'json'],
    { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] },
  );
  return JSON.parse(out) as T;
}

function createActivation(): void {
  const res = awsJson<ActivationResponse>([
    'ssm',
    'create-activation',
    '--default-instance-name',
    INSTANCE_NAME,
    '--iam-role',
    SSM_ROLE_NAME,
    '--registration-limit',
    '1',
    '--tags',
    `Key=project,Value=${INSTANCE_NAME}`,
  ]);

  console.log('\nActivation created. Run this once on the relay (via CloudShell):\n');
  console.log(
    `  sudo bash scripts/04-install-ssm.sh "${res.ActivationId}" "${res.ActivationCode}" "${REGION}"`,
  );
  console.log('\nThen connect from this machine with:\n');
  console.log('  pnpm ssm\n');
}

function resolveTarget(explicitTarget?: string): string {
  if (explicitTarget) return explicitTarget;

  const { InstanceInformationList: list = [] } =
    awsJson<DescribeInstancesResponse>([
      'ssm',
      'describe-instance-information',
      '--filters',
      'Key=ResourceType,Values=ManagedInstance',
    ]);

  const matching = list.filter((i) => i.Name === INSTANCE_NAME && i.InstanceId);
  const online = matching
    .filter((i) => i.PingStatus === 'Online')
    .sort((a, b) =>
      String(b.LastPingDateTime ?? b.RegistrationDate ?? '').localeCompare(
        String(a.LastPingDateTime ?? a.RegistrationDate ?? ''),
      ),
    );

  if (online[0]?.InstanceId) {
    return online[0].InstanceId;
  }

  if (matching[0]?.InstanceId) {
    console.error(
      `Found ${INSTANCE_NAME} (${matching[0].InstanceId}), but status is "${matching[0].PingStatus ?? 'unknown'}".`,
    );
    process.exit(1);
  }

  console.error(
    `No SSM managed instance named "${INSTANCE_NAME}" found in ${REGION}.`,
  );
  console.error(
    'Run `pnpm ssm:activate` and register the relay with scripts/04-install-ssm.sh first.',
  );
  process.exit(1);
}

function startSession(explicitTarget?: string): void {
  const target = resolveTarget(explicitTarget);
  console.log(`Starting SSM session to ${INSTANCE_NAME} (${target}) in ${REGION}...`);

  const result = spawnSync(
    'aws',
    ['ssm', 'start-session', '--region', REGION, '--target', target],
    { stdio: 'inherit' },
  );

  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  process.exit(result.status ?? 0);
}

const [subcommand, arg] = process.argv.slice(2);
if (subcommand === 'activate') {
  createActivation();
} else if (subcommand === '--help' || subcommand === '-h') {
  console.log('Usage:');
  console.log('  pnpm ssm [mi-instance-id]   Start an SSM session to the relay');
  console.log('  pnpm ssm:activate           Create a one-time SSM hybrid activation');
} else {
  const targetArg = subcommand === '--target' ? arg : subcommand;
  startSession(targetArg ?? process.env.SSM_TARGET);
}
