import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  IntakeAnalyzeBodySchema,
  IntakeUploadUrlBodySchema,
  type IntakeUploadUrlResponse,
} from '@blanket-run/shared';
import { ulid } from 'ulid';
import { getUser, requireRoles } from '../lib/auth.js';
import { getIntakeClassifier, parseAndValidateBase64Image } from '../lib/classifier.js';
import { getConfig } from '../lib/config.js';
import { validationError } from '../lib/errors.js';
import type { Router } from '../lib/router.js';

const PRESIGN_EXPIRY_SECONDS = 300;

export function registerIntakeRoutes(router: Router): void {
  router.post('/intake/upload-url', async (ctx) => {
    const user = await getUser(ctx.event);
    requireRoles(user, ['COLLECTION_ADMIN']);

    const body = IntakeUploadUrlBodySchema.parse(ctx.parseJsonBody());
    const cfg = getConfig();
    if (!cfg.intakeBucket) {
      throw validationError(
        'INTAKE_BUCKET is not configured; send imageBase64 directly to /intake/analyze in local dev mode',
      );
    }

    const ext = body.contentType === 'image/png' ? 'png' : 'jpg';
    const s3Key = `intake/${user.userId}/${ulid()}.${ext}`;
    const s3 = new S3Client({ region: cfg.awsRegion });
    const command = new PutObjectCommand({
      Bucket: cfg.intakeBucket,
      Key: s3Key,
      ContentType: body.contentType,
    });

    const uploadUrl = await getSignedUrl(s3, command, {
      expiresIn: PRESIGN_EXPIRY_SECONDS,
    });

    const response: IntakeUploadUrlResponse = {
      uploadUrl,
      s3Key,
      expiresInSeconds: PRESIGN_EXPIRY_SECONDS,
    };
    return response;
  });

  router.post('/intake/analyze', async (ctx) => {
    const user = await getUser(ctx.event);
    requireRoles(user, ['COLLECTION_ADMIN']);

    const body = IntakeAnalyzeBodySchema.parse(ctx.parseJsonBody());
    const cfg = getConfig();
    const classifier = getIntakeClassifier();

    if (body.imageBase64) {
      const { bytes, format } = parseAndValidateBase64Image(body.imageBase64);
      return classifier.analyze({ bytes, format });
    }

    if (body.s3Key) {
      return classifier.analyze({ s3Key: body.s3Key });
    }

    throw validationError(
      cfg.authMode === 'dev'
        ? 'imageBase64 is required in dev mode'
        : 's3Key or imageBase64 is required',
    );
  });
}
