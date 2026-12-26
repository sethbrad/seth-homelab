#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';

const NAME = 'wireguard-relay';
const ROLE = 'wireguard-relay-ssm-role';
const REGION = process.env.AWS_REGION ?? process.env.CDK_DEFAULT_REGION ?? 'us-east-1';

const awsJson = <T>(args: string[]): T =>
  JSON.parse(
    execFileSync('aws', [...args, '--region', REGION, '--output', 'json'], {
      encoding: 'utf8',
      stdio: ['inherit', 'pipe', 'inherit'],
    }),
  ) as T;

const [cmd, arg] = process.argv.slice(2);

if (cmd === '--help' || cmd === '-h') {
  console.log('Usage:\n  pnpm ssm [mi-id]    Start an SSM session to the relay\n  pnpm ssm:activate   Create a one-time SSM hybrid activation');
  process.exit(0);
}

if (cmd === 'activate') {
  const { ActivationId, ActivationCode } = awsJson<{ ActivationId: string; ActivationCode: string }>([
    'ssm', 'create-activation',
    '--default-instance-name', NAME,
    '--iam-role', ROLE,
    '--registration-limit', '1',
    '--tags', `Key=project,Value=${NAME}`,
  ]);
  console.log(`\nRun once on the relay (via CloudShell):\n  sudo bash /opt/seth-homelab/wireguard-relay/scripts/install-ssm.sh "${ActivationId}" "${ActivationCode}" "${REGION}"\n\nThen connect with:\n  pnpm ssm`);
  process.exit(0);
}

let target = (cmd === '--target' ? arg : cmd) ?? process.env.SSM_TARGET;
if (!target) {
  const { InstanceInformationList: list = [] } = awsJson<{
    InstanceInformationList?: Array<{ InstanceId?: string; Name?: string; PingStatus?: string; LastPingDateTime?: string | number }>;
  }>(['ssm', 'describe-instance-information', '--filters', 'Key=ResourceType,Values=ManagedInstance']);

  const online = list
    .filter((i) => i.Name === NAME && i.PingStatus === 'Online' && i.InstanceId)
    .sort((a, b) => String(b.LastPingDateTime ?? '').localeCompare(String(a.LastPingDateTime ?? '')));

  target = online[0]?.InstanceId;
  if (!target) {
    console.error(`No online SSM instance named "${NAME}" in ${REGION}. Run \`pnpm ssm:activate\` first.`);
    process.exit(1);
  }
}

const res = spawnSync(
  'aws',
  [
    'ssm',
    'start-session',
    '--region',
    REGION,
    '--target',
    target,
    '--document-name',
    'AWS-StartInteractiveCommand',
    '--parameters',
    JSON.stringify({
      command: ['cd /opt/seth-homelab 2>/dev/null || cd ~; exec bash -l'],
    }),
  ],
  { stdio: 'inherit' },
);
process.exit(res.status ?? 1);
