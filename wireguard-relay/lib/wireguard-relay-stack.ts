import * as cdk from 'aws-cdk-lib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Construct } from 'constructs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lightsail from 'aws-cdk-lib/aws-lightsail';
import * as route53 from 'aws-cdk-lib/aws-route53';

const DOMAIN_NAME = 'seth-minecraft-server.com';

function wireGuardUserData(): string {
  return readFileSync(
    join(import.meta.dirname, 'wireguard-user-data.sh'),
    'utf8',
  ).replace(/\r\n?/g, '\n');
}

export class WireGuardRelayStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    cdk.Tags.of(this).add('project', 'wireguard-relay');

    const instance = new lightsail.CfnInstance(this, 'WireGuardInstance', {
      instanceName: 'wireguard-relay',
      blueprintId: 'debian_12',
      bundleId: 'nano_3_0',
      networking: {
        ports: [
          {
            accessDirection: 'inbound',
            accessFrom: 'Anywhere (0.0.0.0/0)',
            accessType: 'Public',
            fromPort: 51820,
            toPort: 51820,
            protocol: 'udp',
          },
          {
            accessDirection: 'inbound',
            accessFrom: 'Anywhere (0.0.0.0/0)',
            accessType: 'Public',
            fromPort: 80,
            toPort: 80,
            protocol: 'tcp',
          },
          {
            accessDirection: 'inbound',
            accessFrom: 'Anywhere (0.0.0.0/0)',
            accessType: 'Public',
            fromPort: 443,
            toPort: 443,
            protocol: 'tcp',
          },
          {
            accessDirection: 'inbound',
            accessFrom: 'Anywhere (0.0.0.0/0)',
            accessType: 'Public',
            fromPort: 443,
            toPort: 443,
            protocol: 'udp',
          },
          {
            accessDirection: 'inbound',
            accessFrom: 'Custom',
            accessType: 'Public',
            cidrListAliases: ['lightsail-connect'],
            fromPort: 22,
            toPort: 22,
            protocol: 'tcp',
          },
        ],
      },
      userData: wireGuardUserData(),
    });

    const staticIp = new lightsail.CfnStaticIp(this, 'WireGuardStaticIp', {
      staticIpName: 'wireguard-relay-ip',
      attachedTo: instance.ref,
    });

    const explicitZoneId =
      (this.node.tryGetContext('hostedZoneId') as string | undefined) ??
      process.env.HOSTED_ZONE_ID;

    const hostedZone = explicitZoneId
      ? route53.HostedZone.fromHostedZoneAttributes(this, 'RelayHostedZone', {
          hostedZoneId: explicitZoneId,
          zoneName: DOMAIN_NAME,
        })
      : route53.HostedZone.fromLookup(this, 'RelayHostedZone', {
          domainName: DOMAIN_NAME,
        });

    new route53.ARecord(this, 'RelayApexRecord', {
      zone: hostedZone,
      target: route53.RecordTarget.fromIpAddresses(staticIp.attrIpAddress),
      ttl: cdk.Duration.minutes(5),
    });

    new route53.CnameRecord(this, 'RelayWwwRecord', {
      zone: hostedZone,
      recordName: 'www',
      domainName: DOMAIN_NAME,
      ttl: cdk.Duration.minutes(5),
    });

    const ssmRole = new iam.Role(this, 'RelaySsmRole', {
      roleName: 'wireguard-relay-ssm-role',
      assumedBy: new iam.ServicePrincipal('ssm.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          'AmazonSSMManagedInstanceCore',
        ),
      ],
      description:
        'SSM hybrid activation role for the Lightsail wireguard-relay instance',
    });

    new cdk.CfnOutput(this, 'RelayStaticIp', {
      value: staticIp.attrIpAddress,
      description: 'Public static IP for DNS A records',
    });

    new cdk.CfnOutput(this, 'WireGuardEndpoint', {
      value: `${staticIp.attrIpAddress}:51820`,
      description: 'Public WireGuard endpoint',
    });

    new cdk.CfnOutput(this, 'SsmRoleName', {
      value: ssmRole.roleName,
      description: 'IAM role name for SSM hybrid activation',
    });
  }
}
