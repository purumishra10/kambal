import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { RoleSchema, type Role, type User } from '@blanket-run/shared';
import { getConfig } from '../src/lib/config.js';
import { putUser } from '../src/lib/repos.js';

interface CreateUserArgs {
  email: string;
  name: string;
  role: Role;
  password: string;
  locationIds: string[];
  userPoolId: string;
  region: string;
}

function parseCliArgs(argv: string[]): CreateUserArgs {
  const map = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) {
        throw new Error(`Missing value for --${key}`);
      }
      map.set(key, val);
      i++;
    }
  }

  const email = map.get('email');
  const name = map.get('name');
  const roleRaw = map.get('role') || 'VOLUNTEER';
  const password = map.get('password');
  const locationsRaw = map.get('locations') || '';
  const userPoolId = map.get('pool-id') || process.env.USER_POOL_ID || '';
  const region = map.get('region') || getConfig().awsRegion;

  if (!email || !name || !password || !userPoolId) {
    throw new Error(
      'Usage: npm --workspace @blanket-run/api run user:create -- --email <email> --name <name> --role <VOLUNTEER|COLLECTION_ADMIN|SHELTER_COORD|ADMIN> --password <pwd> [--locations cp-karol-bagh,cp-saket] [--pool-id <USER_POOL_ID>]',
    );
  }

  const role = RoleSchema.parse(roleRaw.toUpperCase());
  const locationIds = locationsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return { email, name, role, password, locationIds, userPoolId, region };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const cognito = new CognitoIdentityProviderClient({ region: args.region });

  let sub: string | undefined;

  try {
    const existing = await cognito.send(
      new AdminGetUserCommand({
        UserPoolId: args.userPoolId,
        Username: args.email,
      }),
    );
    sub = existing.UserAttributes?.find((a) => a.Name === 'sub')?.Value;
    console.log(`Found existing Cognito user for ${args.email} (sub=${sub})`);
  } catch (err: any) {
    if (err?.name !== 'UserNotFoundException') {
      throw err;
    }

    const created = await cognito.send(
      new AdminCreateUserCommand({
        UserPoolId: args.userPoolId,
        Username: args.email,
        MessageAction: 'SUPPRESS',
        UserAttributes: [
          { Name: 'email', Value: args.email },
          { Name: 'email_verified', Value: 'true' },
          { Name: 'name', Value: args.name },
        ],
      }),
    );
    sub = created.User?.Attributes?.find((a) => a.Name === 'sub')?.Value;
    console.log(`Created Cognito user for ${args.email} (sub=${sub})`);
  }

  if (!sub) {
    throw new Error('Could not resolve Cognito sub attribute for user');
  }

  await cognito.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: args.userPoolId,
      Username: args.email,
      Password: args.password,
      Permanent: true,
    }),
  );

  await cognito.send(
    new AdminAddUserToGroupCommand({
      UserPoolId: args.userPoolId,
      Username: args.email,
      GroupName: args.role,
    }),
  );

  const userRow: User = {
    userId: sub,
    name: args.name,
    role: args.role,
    locationIds: args.locationIds,
    createdAt: new Date().toISOString(),
  };
  await putUser(userRow);

  console.log('Provisioned Cognito user & DynamoDB Users row:', {
    userId: userRow.userId,
    email: args.email,
    name: userRow.name,
    role: userRow.role,
    locationIds: userRow.locationIds,
  });
}

main().catch((err) => {
  console.error('Failed to create user:', err instanceof Error ? err.message : err);
  process.exit(1);
});
