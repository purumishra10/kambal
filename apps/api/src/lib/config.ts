export interface ApiConfig {
  awsRegion: string;
  tablePrefix: string;
  dynamodbEndpoint?: string;
  authMode: 'dev' | 'cognito';
  claimTtlMinutes: number;
  notifierMode: 'inapp' | 'sns';
  snsTopicArn?: string;
  weatherMode: 'fixture' | 'live';
  coldThresholdC: number;
  classifierMode: 'mock' | 'bedrock';
  bedrockModelId?: string;
  intakeBucket?: string;
  corsOrigin: string;
  port: number;
}

export function getConfig(): ApiConfig {
  const isLambda = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  const rawEndpoint = process.env.DYNAMODB_ENDPOINT;
  const dynamodbEndpoint =
    rawEndpoint !== undefined
      ? rawEndpoint.trim() || undefined
      : isLambda
        ? undefined
        : 'http://localhost:8000';

  return {
    awsRegion: process.env.AWS_REGION || 'ap-south-1',
    tablePrefix: process.env.TABLE_PREFIX || 'blanketrun-dev-',
    dynamodbEndpoint,
    authMode: process.env.AUTH_MODE === 'cognito' ? 'cognito' : 'dev',
    claimTtlMinutes: Number(process.env.CLAIM_TTL_MINUTES || '180'),
    notifierMode: process.env.NOTIFIER_MODE === 'sns' ? 'sns' : 'inapp',
    snsTopicArn: process.env.SNS_TOPIC_ARN || undefined,
    weatherMode: process.env.WEATHER_MODE === 'live' ? 'live' : 'fixture',
    coldThresholdC: Number(process.env.COLD_THRESHOLD_C || '8'),
    classifierMode: process.env.CLASSIFIER_MODE === 'bedrock' ? 'bedrock' : 'mock',
    bedrockModelId: process.env.BEDROCK_MODEL_ID || undefined,
    intakeBucket: process.env.INTAKE_BUCKET || undefined,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    port: Number(process.env.PORT || '3001'),
  };
}
